import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSearch,
  LayoutTemplate,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { en } from "@/i18n/en";
import { Badge, Card } from "@/components/ui/primitives";

const FEATURE_ICONS = [
  Lock,
  Sparkles,
  CheckCircle2,
  FileSearch,
  LayoutTemplate,
  Download,
];

export default function LandingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-20 space-y-16 sm:space-y-24">
      <section className="text-center max-w-3xl mx-auto space-y-6">
        <Badge tone="indigo" className="px-3 py-1 text-xs">
          <ShieldCheck className="h-3.5 w-3.5" />
          {en.landing.trustBadge}
        </Badge>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 leading-[1.1]">
          {en.landing.headline}
        </h1>

        <p className="text-base sm:text-lg lg:text-xl text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl mx-auto">
          {en.landing.subtitle}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/workspace"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-12 px-7 py-3 rounded-xl bg-indigo-600 text-white text-base font-semibold hover:bg-indigo-500 active:bg-indigo-700 transition-colors shadow-sm"
          >
            <span>{en.landing.cta}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/editor"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-12 px-6 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 text-base font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            {en.landing.secondaryCta}
          </Link>
        </div>

        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xl mx-auto pt-2 leading-relaxed">
          {en.app.temporaryNotice} {en.app.ageNotice}
        </p>
      </section>

      <section className="space-y-8">
        <h2 className="text-center text-2xl sm:text-3xl font-semibold tracking-tight">
          {en.landing.featuresTitle}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {en.landing.features.map((feat, idx) => {
            const Icon = FEATURE_ICONS[idx] ?? Sparkles;
            return (
              <Card key={feat.title} className="p-5 sm:p-6 space-y-2.5">
                <div className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-base">{feat.title}</h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {feat.description}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-zinc-200 dark:border-zinc-800 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
        <p>{en.app.name} — Free, private, portfolio-friendly resume builder.</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/templates" className="hover:text-zinc-900 dark:hover:text-zinc-100">
            {en.nav.templates}
          </Link>
          <Link href="/ats" className="hover:text-zinc-900 dark:hover:text-zinc-100">
            {en.nav.ats}
          </Link>
          <Link href="/settings" className="hover:text-zinc-900 dark:hover:text-zinc-100">
            Privacy & Settings
          </Link>
        </div>
      </footer>
    </div>
  );
}
