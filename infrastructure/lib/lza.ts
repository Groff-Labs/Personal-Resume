/**
 * The one place this repo names its couplings to the landing zone it deploys
 * under.
 *
 * HOW THE NETWORK PERIMETER EXEMPTS THIS REPO. The landing zone used to except
 * a principal or a resource from its network perimeter by a tag in its reserved
 * `LZA:*` namespace, and this repo applied that tag to the deploy role, the chat
 * execution role, the counters table and the chat log group. It no longer does.
 * The landing zone now exempts these principals by role NAME:
 *
 *  - the SCP network perimeter exempts `cv-website-github-actions` and
 *    `cv-chat-exec-*`;
 *  - the RCP network perimeter exempts `cv-chat-exec-*` as the calling
 *    principal, which covers the counters table and the log group, so neither
 *    needs a resource tag any more.
 *
 * So THE ROLE NAMES BELOW ARE LOAD-BEARING. Rename either and every call that
 * role makes from outside the trusted networks is denied: deploys from GitHub
 * Actions for the first, the chat Lambda's Bedrock, DynamoDB and log writes for
 * the second, at runtime rather than at deploy.
 *
 * DO NOT SET `LZA:*` TAGS FROM THIS REPO. The landing zone has an SCP that denies
 * any principal except its own admins from setting or removing a tag whose key
 * starts with `LZA:`, so adding one in a stack would fail the deploy. A jest
 * assertion fails the build if any resource carries such a tag.
 */

/**
 * Role assumed by GitHub Actions through OIDC (`github-oidc-stack.ts`). The
 * landing zone exempts it from the SCP network perimeter by this exact name.
 */
export const DEPLOY_ROLE_NAME = 'cv-website-github-actions';

/**
 * Prefix of the chat Lambda's execution role, named `cv-chat-exec-<stage>`
 * (`chat-api.ts`). The landing zone exempts `cv-chat-exec-*` from both the SCP
 * and the RCP network perimeter.
 */
export const CHAT_EXEC_ROLE_PREFIX = 'cv-chat-exec-';

/** The chat execution role name for a stage. */
export const chatExecRoleName = (stage: string): string => `${CHAT_EXEC_ROLE_PREFIX}${stage}`;

/**
 * Resource name prefix the landing zone's deny-Lambda-outside-a-VPC statement
 * excepts by `NotResource`. **Load-bearing**: rename the functions and the
 * deploy is denied. Kept here next to the role names because all three are the
 * same kind of fact: a coupling to policy this repo does not own.
 */
export const CHAT_FUNCTION_PREFIX = 'cv-chat-';
