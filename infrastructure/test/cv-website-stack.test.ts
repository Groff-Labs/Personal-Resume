import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { CvWebsiteStack } from '../lib/cv-website-stack';
import { GitHubOidcStack } from '../lib/github-oidc-stack';

/**
 * Synth-time guards for the things that fail *silently* in this stack.
 *
 * These exist because the failure modes are invisible until production breaks:
 * an origin reordering strips OAC and the whole site becomes /404.html, and a
 * Lambda-backed custom resource is denied by an LZA SCP at deploy time rather
 * than at synth time.
 */
function synth(stage = 'dev', overrides: Record<string, string> = {}): Template {
  // Load the real cdk.json context. `new cdk.App()` in a unit test gets none of
  // the ~90 feature flags (the CLI passes them via CDK_CONTEXT_JSON), so without
  // this the test would synth a different stack than the one that deploys.
  const context = JSON.parse(
    readFileSync(join(__dirname, '..', 'cdk.json'), 'utf8'),
  ).context as Record<string, unknown>;

  const app = new cdk.App({ context });
  const stack = new CvWebsiteStack(app, `CvWebsite-${stage}`, {
    env: { account: '111111111111', region: 'us-east-1' },
    stage,
    domainName: stage === 'prod' ? 'example.com' : `${stage}.example.com`,
    resourcePrefix: 'test-prefix',
    ...overrides,
  });
  return Template.fromStack(stack);
}

describe('CvWebsiteStack', () => {
  const template = synth();

  it('keeps OriginAccessControl on the S3 origin regardless of origin order', () => {
    // The OAC used to be wired with
    //   addPropertyOverride('DistributionConfig.Origins.0.OriginAccessControlId', ...)
    // CDK orders Origins by bind order, so adding a third origin could shift the
    // bucket off index 0 and silently strip its OAC. This asserts by identity,
    // not by position.
    const dist = Object.values(
      template.findResources('AWS::CloudFront::Distribution'),
    )[0] as { Properties: { DistributionConfig: { Origins: Record<string, unknown>[] } } };

    const origins = dist.Properties.DistributionConfig.Origins;
    const s3Origin = origins.find((o) => 'S3OriginConfig' in o);

    expect(s3Origin).toBeDefined();
    expect(s3Origin!.OriginAccessControlId).toBeDefined();
  });

  it('creates no Lambda-backed custom resources', () => {
    // LZA's NetworkPerimeter-SCP DenyLambdaWithoutVPC blocks lambda:CreateFunction
    // when lambda:VpcIds is null, and this account has no VPC. Constructs like
    // autoDeleteObjects / BucketDeployment / logRetention fail at deploy, not synth.
    const customResources = Object.entries(template.toJSON().Resources as Record<
      string,
      { Type: string }
    >).filter(([, r]) => r.Type.startsWith('Custom::'));

    expect(customResources.map(([id]) => id)).toEqual([]);
  });

  it('grants the website bucket exactly one read path', () => {
    // Before the OAC migration this carried two Allow s3:GetObject statements:
    // a legacy OAI grant (Principal.CanonicalUser) that nothing used, plus the
    // OAC grant. Two read paths where one is needed is one too many.
    const policies = template.findResources('AWS::S3::BucketPolicy');
    const websitePolicy = Object.values(policies).find((p) =>
      JSON.stringify(p).includes('WebsiteBucket'),
    ) as { Properties: { PolicyDocument: { Statement: { Principal?: unknown }[] } } };

    const reads = websitePolicy.Properties.PolicyDocument.Statement.filter((s) =>
      JSON.stringify(s).includes('s3:GetObject'),
    );

    expect(reads).toHaveLength(1);
    expect(JSON.stringify(reads[0].Principal)).toContain('cloudfront.amazonaws.com');
    expect(JSON.stringify(reads[0].Principal)).not.toContain('CanonicalUser');
  });

  it('creates no legacy CloudFrontOriginAccessIdentity', () => {
    expect(
      Object.keys(template.findResources('AWS::CloudFront::CloudFrontOriginAccessIdentity')),
    ).toEqual([]);
  });

  it('preserves the existing OAC name so the resource is not replaced', () => {
    template.hasResourceProperties('AWS::CloudFront::OriginAccessControl', {
      OriginAccessControlConfig: {
        Name: 'cv-website-oac-dev',
        OriginAccessControlOriginType: 's3',
        SigningBehavior: 'always',
        SigningProtocol: 'sigv4',
      },
    });
  });

  it('attaches the trailing-slash rewrite to the default behaviour only', () => {
    const dist = Object.values(
      template.findResources('AWS::CloudFront::Distribution'),
    )[0] as {
      Properties: {
        DistributionConfig: {
          DefaultCacheBehavior: Record<string, unknown>;
          CacheBehaviors?: Record<string, unknown>[];
        };
      };
    };
    const dc = dist.Properties.DistributionConfig;

    expect(dc.DefaultCacheBehavior.FunctionAssociations).toBeDefined();
    for (const b of dc.CacheBehaviors ?? []) {
      expect(b.FunctionAssociations).toBeUndefined();
    }
  });

  it('replaces the dev certificate but never the prod one', () => {
    // CERT_GENERATION bumps a stage's certificate logical id to force a new
    // certificate. A slip that renamed prod's would make the next promote
    // re-issue the live site's certificate. Prod must keep the original id.
    const certIds = (t: Template) =>
      Object.keys(t.findResources('AWS::CertificateManager::Certificate'));
    expect(certIds(synth('prod'))).toEqual([expect.stringMatching(/^Certificate[0-9A-F]{8}$/)]);
    expect(certIds(synth('dev'))).toEqual([expect.stringMatching(/^Certificate2[0-9A-F]{8}$/)]);
  });

  it('keeps the prod bucket on RETAIN', () => {
    const prod = synth('prod');
    const buckets = prod.findResources('AWS::S3::Bucket');
    const website = Object.entries(buckets).find(([id]) => id.startsWith('WebsiteBucket'));
    expect(website?.[1].DeletionPolicy).toBe('Retain');
  });
});

describe('ChatApi (chat enabled)', () => {
  const template = synth('dev', { chatModelId: 'amazon.nova-lite-v1:0' });

  it('names the function to match the SCP NotResource carve-out', () => {
    // network-perimeter.json exempts arn:aws:lambda:*:*:function:cv-chat-*
    // from DenyLambdaWithoutVPC. Rename this and the deploy is denied.
    const fns = Object.values(template.findResources('AWS::Lambda::Function')) as Array<{
      Properties: { FunctionName?: string; VpcConfig?: unknown };
    }>;
    expect(fns).toHaveLength(1);
    expect(fns[0].Properties.FunctionName).toMatch(/^cv-chat-/);
    // Must run OUTSIDE a VPC: that is the whole point of the carve-out.
    expect(fns[0].Properties.VpcConfig).toBeUndefined();
    // No reserved concurrency: the account quota is 10 and AWS requires 10 to
    // stay unreserved, so any value here fails the deploy. The quota is the cap
    // instead. If the quota is raised, set this explicitly and update the test.
    expect(
      (fns[0].Properties as { ReservedConcurrentExecutions?: number })
        .ReservedConcurrentExecutions,
    ).toBeUndefined();
  });

  it('names the execution role to match the landing-zone exemption', () => {
    // The SCP and RCP network perimeters exempt cv-chat-exec-* by role name.
    // That exemption is what lets the Lambda call Bedrock and write to the
    // counters table and the log group; rename the role and those calls are
    // denied at runtime, not at deploy. Asserted as a literal on purpose, so
    // changing the constant in lib/lza.ts fails here too.
    template.hasResourceProperties('AWS::IAM::Role', { RoleName: 'cv-chat-exec-dev' });
    const fns = Object.values(template.findResources('AWS::Lambda::Function'));
    const roles = template.findResources('AWS::IAM::Role');
    const [roleId] = Object.entries(roles).find(
      ([, r]) => (r as { Properties: { RoleName?: string } }).Properties.RoleName === 'cv-chat-exec-dev',
    ) ?? [];
    expect(roleId).toBeDefined();
    // ...and it is the role the function actually runs as.
    expect(fns).toHaveLength(1);
    expect(fns[0].Properties.Role).toEqual({ 'Fn::GetAtt': [roleId, 'Arn'] });
    synth('prod', { chatModelId: 'amazon.nova-lite-v1:0' })
      .hasResourceProperties('AWS::IAM::Role', { RoleName: 'cv-chat-exec-prod' });
  });

  it('keeps the function URL unreachable without a CloudFront signature', () => {
    template.hasResourceProperties('AWS::Lambda::Url', {
      AuthType: 'AWS_IAM',
      InvokeMode: 'RESPONSE_STREAM',
    });
  });

  it('forwards the viewer IP and the OAC payload hash, and nothing else', () => {
    const policies = Object.values(
      template.findResources('AWS::CloudFront::OriginRequestPolicy'),
    ) as Array<{ Properties: { OriginRequestPolicyConfig: Record<string, never> } }>;

    const chatPolicy = policies
      .map((p) => p.Properties.OriginRequestPolicyConfig as unknown as {
        Name: string;
        HeadersConfig: { Headers: string[] };
        CookiesConfig: { CookieBehavior: string };
      })
      .find((c) => c.Name.includes('chat'));

    expect(chatPolicy).toBeDefined();
    const headers = chatPolicy!.HeadersConfig.Headers.map((h) => h.toLowerCase());
    // The only client IP CloudFront will not let a viewer forge.
    expect(headers).toContain('cloudfront-viewer-address');
    // Authorization would collide with the OAC signature.
    expect(headers).not.toContain('authorization');
    // x-amz-content-sha256 must NOT be listed. CloudFront rejects it at deploy
    // time ("that is not allowed") because it manages the header itself when
    // signing to a Lambda OAC origin. The viewer still sends it; naming it here
    // fails the stack. This assertion exists because an earlier version did
    // name it and the deploy rolled back.
    expect(headers).not.toContain('x-amz-content-sha256');
    expect(chatPolicy!.CookiesConfig.CookieBehavior).toBe('none');
  });

  it('disables edge compression on the chat behaviour so streaming works', () => {
    const dist = Object.values(
      template.findResources('AWS::CloudFront::Distribution'),
    )[0] as { Properties: { DistributionConfig: { CacheBehaviors: Record<string, unknown>[] } } };

    const chat = dist.Properties.DistributionConfig.CacheBehaviors.find(
      (b) => b.PathPattern === '/api/chat',
    );
    expect(chat).toBeDefined();
    expect(chat!.Compress).toBe(false);
  });

  it('still keeps OAC on the S3 origin with a third origin present', () => {
    // This is the regression the Step 1 refactor was for: three origins now.
    const dist = Object.values(
      template.findResources('AWS::CloudFront::Distribution'),
    )[0] as { Properties: { DistributionConfig: { Origins: Record<string, unknown>[] } } };

    const origins = dist.Properties.DistributionConfig.Origins;
    expect(origins.length).toBe(3);
    const s3Origin = origins.find((o) => 'S3OriginConfig' in o);
    expect(s3Origin?.OriginAccessControlId).toBeDefined();
  });

  it('never points the Lambda at the DRAFT guardrail version', () => {
    // A CFN-created guardrail is DRAFT, and inference against DRAFT throws
    // ValidationException while an update is in flight.
    const fns = Object.values(template.findResources('AWS::Lambda::Function')) as Array<{
      Properties: { Environment: { Variables: Record<string, unknown> } };
    }>;
    const vars = fns[0].Properties.Environment.Variables;
    expect(vars.GUARDRAIL_VERSION).not.toBe('DRAFT');
    expect(vars.MODEL_ID).toBe('amazon.nova-lite-v1:0');
  });

  it('blocks secrets both ways but only anonymises contact details on input', () => {
    // Filtering EMAIL on OUTPUT would redact the contact handoff, which is the
    // one answer this assistant exists to give.
    const guardrails = Object.values(template.findResources('AWS::Bedrock::Guardrail')) as Array<{
      Properties: {
        SensitiveInformationPolicyConfig: {
          PiiEntitiesConfig: Array<{ Type: string; Action: string; OutputEnabled?: boolean }>;
        };
      };
    }>;
    const pii = guardrails[0].Properties.SensitiveInformationPolicyConfig.PiiEntitiesConfig;

    const email = pii.find((e) => e.Type === 'EMAIL');
    expect(email?.Action).toBe('ANONYMIZE');
    expect(email?.OutputEnabled).toBe(false);

    const ssn = pii.find((e) => e.Type === 'US_SOCIAL_SECURITY_NUMBER');
    expect(ssn?.Action).toBe('BLOCK');
    expect(ssn?.OutputEnabled).toBeUndefined();
  });

  it('scopes bedrock permissions to Nova and the stack\'s own guardrails', () => {
    const policies = Object.values(template.findResources('AWS::IAM::Policy')) as Array<{
      Properties: { PolicyDocument: { Statement: Array<Record<string, unknown>> } };
    }>;
    const statements = policies.flatMap((p) => p.Properties.PolicyDocument.Statement);
    const invoke = statements.find((s) => s.Sid === 'InvokeNovaOnly');

    expect(invoke).toBeDefined();
    const resources = JSON.stringify(invoke!.Resource);
    expect(resources).toContain('amazon.nova-');
    // No blanket foundation-model access.
    expect(resources).not.toContain('foundation-model/*');
  });
});

describe('ChatApi (chat disabled)', () => {
  // A fork without the SCP carve-out must still be able to deploy the site.
  const template = synth('dev', { chatModelId: '' });

  it('creates no chat resources at all', () => {
    expect(Object.keys(template.findResources('AWS::Lambda::Function'))).toEqual([]);
    expect(Object.keys(template.findResources('AWS::DynamoDB::Table'))).toEqual([]);
    expect(Object.keys(template.findResources('AWS::Bedrock::Guardrail'))).toEqual([]);
  });

  it('leaves the distribution with its original two behaviours', () => {
    const dist = Object.values(
      template.findResources('AWS::CloudFront::Distribution'),
    )[0] as { Properties: { DistributionConfig: { CacheBehaviors: Record<string, unknown>[] } } };
    const patterns = dist.Properties.DistributionConfig.CacheBehaviors.map((b) => b.PathPattern);
    expect(patterns).toEqual(['/js/*', '/api/event']);
  });
});

describe('chat alarms', () => {
  /*
   * These exist because a chat throwing on every request is indistinguishable
   * from a chat nobody used: the spend counter stays empty and the logs stay
   * quiet. Prod only, because dev exists to be broken while testing and
   * alarming on it would train everyone to ignore the emails.
   */
  // `synth()` does not pass chatModelId, and chatEnabled is derived from it,
  // so without this override the whole chat construct is absent and every
  // assertion below would pass for the wrong reason.
  const prod = synth('prod', { chatModelId: 'amazon.nova-lite-v1:0' });

  it('creates three alarms, all with an action', () => {
    prod.resourceCountIs('AWS::CloudWatch::Alarm', 3);
    // An alarm with no action is visible only in a console nobody opens. If
    // this count ever drops, someone has created monitoring theatre.
    const alarms = prod.findResources('AWS::CloudWatch::Alarm');
    for (const [name, res] of Object.entries(alarms)) {
      // Name included in the object so a failure says which alarm.
      expect({ name, hasAction: !!res.Properties.AlarmActions }).toEqual({
        name,
        hasAction: true,
      });
      expect(res.Properties.AlarmActions.length).toBeGreaterThan(0);
    }
  });

  it('treats missing data as not breaching', () => {
    // At this traffic most five-minute windows have no datapoints, and the
    // default would leave every alarm permanently INSUFFICIENT_DATA, which
    // looks the same as broken monitoring.
    const alarms = prod.findResources('AWS::CloudWatch::Alarm');
    for (const [name, res] of Object.entries(alarms)) {
      expect({ name, treat: res.Properties.TreatMissingData }).toEqual({
        name,
        treat: 'notBreaching',
      });
    }
  });

  it('subscribes an email to a topic, natively', () => {
    prod.resourceCountIs('AWS::SNS::Topic', 1);
    prod.hasResourceProperties('AWS::SNS::Subscription', { Protocol: 'email' });
  });

  it('does not tag the SNS topic from the reserved namespace', () => {
    /*
     * SNS is absent from the resource-perimeter RCP's action list, so this
     * topic needs no exemption at all. A reserved-namespace tag would also be
     * denied, because `sns:TagResource` with an `LZA:` key is covered by the
     * tag-modification SCP. The stack-wide check below covers this too; this
     * one is kept as the topic's own guard.
     */
    const topics = prod.findResources('AWS::SNS::Topic');
    for (const [, res] of Object.entries(topics)) {
      const tags = (res.Properties?.Tags ?? []) as Array<{ Key: string }>;
      expect(tags.some((t) => t.Key.startsWith('LZA:'))).toBe(false);
    }
  });

  it('keeps alarm and topic names clear of the AWSAccelerator prefix', () => {
    // The landing zone's SNS and CloudWatch guard statements are scoped to
    // AWSAccelerator-* ARNs. Naming anything with that prefix would make our
    // own resources undeletable by our own deploy role.
    const json = JSON.stringify(prod.toJSON());
    expect(json).not.toMatch(/"AWSAccelerator-/);
  });

  it('creates none of it on dev', () => {
    // The override matters: without it this passes because there is no chat at
    // all, which proves nothing about the stage check.
    const dev = synth('dev', { chatModelId: 'amazon.nova-lite-v1:0' });
    dev.resourceCountIs('AWS::Lambda::Function', 1); // chat IS enabled here
    dev.resourceCountIs('AWS::CloudWatch::Alarm', 0);
    dev.resourceCountIs('AWS::SNS::Topic', 0);
  });
});

describe('GitHubOidcStack', () => {
  const app = new cdk.App();
  const stack = new GitHubOidcStack(app, 'CvWebsite-OIDC', {
    env: { account: '111111111111', region: 'us-east-1' },
    githubOrg: 'example-org',
    githubRepo: 'example-repo',
    resourcePrefix: 'test-prefix',
  });
  const oidc = Template.fromStack(stack);

  it('names the deploy role to match the landing-zone exemption', () => {
    // The SCP network perimeter exempts this role by exact name, and both
    // workflows build its ARN from the same literal. A literal here on purpose,
    // so a change to the constant in lib/lza.ts fails the build.
    oidc.resourceCountIs('AWS::IAM::Role', 1);
    oidc.hasResourceProperties('AWS::IAM::Role', { RoleName: 'cv-website-github-actions' });
  });
});

describe('landing-zone tag namespace', () => {
  /*
   * A landing-zone SCP denies everyone but its admins from setting or removing
   * a tag whose key starts with `LZA:`. A stack that adds one fails to deploy,
   * so no resource in any stack here may carry one. The perimeter exemptions
   * this repo needs are by role name instead (see lib/lza.ts).
   *
   * Walks every property, not just top-level `Tags`, because some resource
   * types nest them (TagSpecifications, DistributionConfig and similar) and
   * some take a key/value map rather than a list.
   */
  function lzaTagKeys(value: unknown, underTags = false): string[] {
    if (Array.isArray(value)) return value.flatMap((v) => lzaTagKeys(v, underTags));
    if (value === null || typeof value !== 'object') return [];
    const found: string[] = [];
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const isTags = /tags$/i.test(k);
      if (underTags && k === 'Key' && typeof v === 'string' && v.startsWith('LZA:')) found.push(v);
      if (isTags && v && typeof v === 'object' && !Array.isArray(v)) {
        found.push(...Object.keys(v as Record<string, unknown>).filter((t) => t.startsWith('LZA:')));
      }
      found.push(...lzaTagKeys(v, underTags || isTags));
    }
    return found;
  }

  function resourcesOf(t: Template): [string, unknown][] {
    return Object.entries((t.toJSON() as { Resources?: Record<string, unknown> }).Resources ?? {});
  }

  const app = new cdk.App();
  const oidc = Template.fromStack(new GitHubOidcStack(app, 'CvWebsite-OIDC', {
    env: { account: '111111111111', region: 'us-east-1' },
    githubOrg: 'example-org',
    githubRepo: 'example-repo',
    resourcePrefix: 'test-prefix',
  }));

  const templates: Record<string, Template> = {
    'dev, chat on': synth('dev', { chatModelId: 'amazon.nova-lite-v1:0' }),
    'prod, chat on': synth('prod', { chatModelId: 'amazon.nova-lite-v1:0' }),
    'prod, chat off': synth('prod', { chatModelId: '' }),
    'OIDC': oidc,
  };

  it('the walker would catch a tag if one were there', () => {
    // Guards the guard: a walker that never matches would pass every stack.
    expect(lzaTagKeys({ Properties: { Tags: [{ Key: 'LZA:X', Value: 'y' }] } })).toEqual(['LZA:X']);
    expect(lzaTagKeys({ Properties: { Tags: { 'LZA:X': 'y' } } })).toEqual(['LZA:X']);
    expect(lzaTagKeys({ Properties: { Tags: [{ Key: 'Project', Value: 'LZA:X' }] } })).toEqual([]);
  });

  for (const [name, t] of Object.entries(templates)) {
    it(`no resource carries an LZA: tag key (${name})`, () => {
      const offenders = resourcesOf(t)
        .map(([id, r]) => [id, lzaTagKeys(r)] as const)
        .filter(([, keys]) => keys.length > 0);
      expect(offenders).toEqual([]);
    });
  }
});
