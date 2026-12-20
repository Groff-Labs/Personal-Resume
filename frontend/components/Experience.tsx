"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ExternalLink, MapPin } from "lucide-react";
import { jobs } from "@/lib/data/jobs";

// Extract start year from strings like "May 2024" or "Present"
function startYear(date: string): string {
  const m = date.match(/\b(19|20)\d{2}\b/);
  return m ? m[0] : date;
}

export default function Experience() {
  // Expand the most recent role. Tracks jobs[0] rather than a hardcoded id so
  // this keeps working when the current role changes.
  const [expandedJob, setExpandedJob] = useState<string>(jobs[0]?.id ?? "");

  // Opening a card collapses whichever one was open. When that card sits ABOVE
  // the one just clicked, its collapse removes height above the click point, so
  // the page slides up under an unchanged scroll offset and the reader gets
  // dumped into Education or Certifications.
  //
  // Fix: pin the clicked header where it was. The collapse is a 250ms height
  // animation, so a single post-render correction only catches the first frame;
  // this re-pins every frame until the animation settles.
  const anchor = useRef<{ el: HTMLElement; top: number } | null>(null);

  useEffect(() => {
    const a = anchor.current;
    if (!a) return;
    let raf = 0;
    const until = performance.now() + 350; // 250ms animation + headroom
    const pin = () => {
      const delta = a.el.getBoundingClientRect().top - a.top;
      // "instant" matters: globals.css sets scroll-behavior:smooth, which would
      // otherwise animate each correction and fight the pinning.
      if (delta !== 0) window.scrollBy({ top: delta, behavior: "instant" });
      if (performance.now() < until) {
        raf = requestAnimationFrame(pin);
      } else {
        anchor.current = null;
      }
    };
    raf = requestAnimationFrame(pin);
    return () => cancelAnimationFrame(raf);
  }, [expandedJob]);

  const toggle = (id: string, open: boolean, el: HTMLElement) => {
    anchor.current = { el, top: el.getBoundingClientRect().top };
    setExpandedJob(open ? "" : id);
  };

  return (
    <section id="experience" className="section-container bg-surface-1">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        viewport={{ once: true }}
      >
        <h2 className="section-title">Experience</h2>

        {/*
          * Timeline rail container. The rail -- line, year labels and dots --
          * is DESKTOP ONLY, and the left padding that makes room for it goes
          * with it.
          *
          * It cost 72px, which is 23% of a 320px viewport, and it was spending
          * that to show a start year the card already states more precisely
          * ("2024" in the gutter versus "May 2024 - Present" in the card). The
          * knock-on was real: the meta column was left 82px, so a single
          * 104px word like "Vivsoft Technologies" was clipped mid-glyph by the
          * card's `overflow-hidden`. Dropping the rail takes that column to
          * 154px at 320px and 224px at 390px.
          *
          * Every rail element is already `aria-hidden`, so hiding it below md
          * costs a screen reader nothing — it was decoration at every width,
          * and only desktop has the room to spare for it.
          */}
        <div className="max-w-4xl mx-auto relative md:pl-[96px]">
          {/* Vertical rail */}
          <div
            aria-hidden
            className="hidden md:block absolute left-[60px] md:left-[80px] top-3 bottom-3 w-px bg-line"
          />

          <div className="space-y-4">
            {jobs.map((job, index) => {
              const isOpen = expandedJob === job.id;
              const year = startYear(job.startDate);
              return (
                <motion.div
                  key={job.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: index * 0.04 }}
                  viewport={{ once: true }}
                  className="relative"
                >
                  {/* Year label in the gutter */}
                  <span
                    aria-hidden
                    className={`hidden md:block absolute left-[-72px] md:left-[-96px] top-[18px] w-[48px] md:w-[64px] text-right font-mono text-xs tracking-wider ${
                      isOpen ? "text-accent font-semibold" : "text-ink-subtle"
                    }`}
                  >
                    {year}
                  </span>

                  {/* Rail dot */}
                  <span
                    aria-hidden
                    className={`hidden md:block absolute left-[-17px] md:left-[-21px] top-5 w-3 h-3 rounded-full border-2 border-surface-1 transition-colors ${
                      isOpen ? "bg-accent" : "bg-line"
                    }`}
                  />

                  <div className="card p-0 overflow-hidden">
                    {/* Collapsed header (always visible) */}
                    <button
                      type="button"
                      onClick={(e) => toggle(job.id, isOpen, e.currentTarget)}
                      className="w-full text-left flex items-center gap-4 p-5 group"
                      aria-expanded={isOpen}
                    >
                      {/* Logo */}
                      <div
                        className="relative w-10 h-10 shrink-0 rounded-md border border-line overflow-hidden flex items-center justify-center"
                        style={{ backgroundColor: job.logoBg ?? "#ffffff" }}
                      >
                        {job.logo && (
                          <Image
                            src={job.logo}
                            alt={`${job.company} logo`}
                            fill
                            sizes="40px"
                            className="object-contain p-1"
                          />
                        )}
                      </div>

                      {/* Meta — stacked on sm, inline on md+ */}
                      {/* `flex flex-col` on mobile purely so the date can be
                          reordered; on md+ this is still the three-column grid
                          and DOM order governs. */}
                      <div className="flex-1 min-w-0 flex flex-col md:grid md:grid-cols-[minmax(0,auto)_minmax(0,1fr)_auto] md:items-center md:gap-4">
                        {/* `wrap-break-word` because wrapping alone is not enough: at
                            320px the timeline gutter leaves this column 82px, and
                            "Vivsoft Technologies" is one 104px word with nowhere to
                            wrap, so the card's `overflow-hidden` cut it mid-glyph.
                            It only engages when a word cannot fit, so nothing
                            changes at any width where the name already fits. */}
                        <div className="font-semibold text-ink wrap-break-word group-hover:text-accent transition-colors">
                          {job.company}
                        </div>
                        {/* Not truncated: titles here run long (e.g. "Sr. Pre-Sales
                            Solutions Architect / Team Lead") and clipping them hid
                            the part that matters. Wraps instead. */}
                        <div className="text-sm text-accent text-pretty wrap-break-word">
                          {job.title}
                          {job.roles && job.roles.length > 1 && (
                            <span className="ml-2 whitespace-nowrap text-xs text-ink-subtle">
                              · {job.roles.length} roles
                            </span>
                          )}
                        </div>
                        {/* `md:whitespace-nowrap`, not `whitespace-nowrap`. Unqualified, it
                            applied on mobile too, where this column is ~152px and
                            "September 2023 – December 2024" needs 216px, so the date
                            overflowed its box by up to 64px on three cards. It was
                            written for the desktop `md:grid` column, whose width is
                            `auto`; every sibling class here is already md-scoped. */}
                        {/* `order-first md:order-0`: on a phone the date
                            leads the card, which is the chronological signpost
                            the rail used to give and the order a CV is skimmed
                            in -- when, then what. Reset at md, where the grid
                            puts it back in the right-hand column and DOM order
                            decides. Done with `order` rather than a second
                            md:hidden copy so the date exists once. */}
                        <div className="order-first md:order-0 font-mono text-xs text-ink-subtle md:text-right md:whitespace-nowrap">
                          {job.startDate} – {job.endDate}
                        </div>
                      </div>

                      <motion.div
                        animate={{ rotate: isOpen ? 180 : 0 }}
                        transition={{ duration: 0.2 }}
                        className="text-ink-subtle shrink-0"
                      >
                        <ChevronDown className="w-5 h-5" />
                      </motion.div>
                    </button>

                    {/* Expanded body */}
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.25 }}
                          className="overflow-hidden border-t border-line"
                        >
                          <div className="grid md:grid-cols-[minmax(0,1fr)_2fr] gap-6 md:gap-8 p-5 md:p-6">
                            {/* Left: meta */}
                            <div className="space-y-3 text-sm">
                              {job.logo && (
                                <div
                                  className="relative w-full aspect-3/2 max-w-[180px] border border-line rounded-md overflow-hidden"
                                  style={{ backgroundColor: job.logoBg ?? "#ffffff" }}
                                >
                                  <Image
                                    src={job.logo}
                                    alt={`${job.company} logo`}
                                    fill
                                    sizes="180px"
                                    className="object-contain p-3"
                                  />
                                </div>
                              )}
                              {job.location && (
                                <div className="flex items-start gap-2 text-ink-muted">
                                  <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
                                  <span>{job.location}</span>
                                </div>
                              )}
                              {job.website && (
                                <a
                                  href={job.website}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-accent hover:text-accent-light break-all"
                                >
                                  {job.website.replace(/^https?:\/\//, "")}
                                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                </a>
                              )}
                              <div className="font-mono text-xs text-ink-subtle pt-2 border-t border-line">
                                {job.startDate} – {job.endDate}
                              </div>
                            </div>

                            {/* Right: promotion path, or a single role */}
                            <div>
                              {job.roles ? (
                                <ol className="space-y-6">
                                  {job.roles.map((role, ri) => (
                                    <li
                                      key={`${role.title}-${role.startDate}`}
                                      className={ri > 0 ? "pt-6 border-t border-line" : ""}
                                    >
                                      <h3 className="text-base font-semibold text-ink">
                                        {role.title}
                                      </h3>
                                      <p className="font-mono text-xs text-ink-subtle mb-3">
                                        {role.startDate} – {role.endDate}
                                      </p>
                                      <ul className="space-y-2.5">
                                        {role.responsibilities.map((r, i) => (
                                          <li key={i} className="flex gap-3 text-ink-muted leading-relaxed">
                                            <span className="text-accent mt-1 shrink-0 select-none">
                                              ▸
                                            </span>
                                            <span>{r}</span>
                                          </li>
                                        ))}
                                      </ul>
                                    </li>
                                  ))}
                                </ol>
                              ) : (
                                <>
                                  <h3 className="text-base font-semibold text-ink mb-1">
                                    {job.title}
                                  </h3>
                                  <p className="text-sm text-ink-subtle mb-4">
                                    {job.company}
                                  </p>
                                  <ul className="space-y-2.5">
                                    {job.responsibilities?.map((r, i) => (
                                      <li key={i} className="flex gap-3 text-ink-muted leading-relaxed">
                                        <span className="text-accent mt-1 shrink-0 select-none">
                                          ▸
                                        </span>
                                        <span>{r}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Footer strip */}
        <div className="text-center max-w-3xl mx-auto mt-10 space-y-1 text-sm">
          <p className="text-ink-muted">
            See the{" "}
            <a
              href="/blog/"
              className="text-accent hover:text-accent-light font-medium"
            >
              blog archive
            </a>{" "}
            for technology write-ups from 2015–2020 (read-only).
          </p>
          <p className="text-ink-subtle text-xs">
            Letters of recommendation and contact information for all previous
            employers available upon request.
          </p>
        </div>
      </motion.div>
    </section>
  );
}
