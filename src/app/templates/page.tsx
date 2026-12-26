"use client";

import { useRouter } from "next/navigation";
import { AlertTriangle, Check, ShieldCheck } from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { TEMPLATE_CONFIGS } from "@/lib/templates/config";
import { ResumePreview } from "@/components/resume/ResumePreview";
import { Badge, Button, Card, cn } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const ACCENT_PRESETS = [
  "#3730a3",
  "#18181b",
  "#1e3a5f",
  "#0f766e",
  "#0369a1",
  "#047857",
  "#9d174d",
];

export default function TemplatesPage() {
  const router = useRouter();
  const activeVersion = useResumeStore((s) => s.getActiveVersion());
  const setTemplate = useResumeStore((s) => s.setTemplate);
  const updateActiveResume = useResumeStore((s) => s.updateActiveResume);
  const pushToast = useResumeStore((s) => s.pushToast);

  const resume = activeVersion.resume;

  return (
    <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{en.templates.title}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {en.templates.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-zinc-500">
            {en.templates.accentColor}:
          </span>
          {ACCENT_PRESETS.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Set accent color ${hex}`}
              onClick={() =>
                updateActiveResume((r) => ({
                  ...r,
                  meta: { ...r.meta, accentColorOverride: hex },
                }))
              }
              className={cn(
                "h-7 w-7 rounded-full border-2 cursor-pointer transition-transform hover:scale-110",
                resume.meta.accentColorOverride === hex
                  ? "border-zinc-900 dark:border-white scale-110"
                  : "border-transparent"
              )}
              style={{ backgroundColor: hex }}
            />
          ))}
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              updateActiveResume((r) => ({
                ...r,
                meta: { ...r.meta, accentColorOverride: undefined },
              }))
            }
          >
            {en.templates.resetAccent}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {TEMPLATE_CONFIGS.map((tpl) => {
          const isActive = resume.meta.templateId === tpl.id;
          const previewResume = {
            ...resume,
            meta: {
              ...resume.meta,
              templateId: tpl.id,
              sectionOrder: tpl.defaultSectionOrder,
              accentColorOverride: isActive ? resume.meta.accentColorOverride : undefined,
            },
          };

          return (
            <Card
              key={tpl.id}
              className={cn(
                "p-4 flex flex-col gap-3 transition-all",
                isActive && "ring-2 ring-indigo-600"
              )}
            >
              <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 p-2 max-h-60 pointer-events-none">
                <ResumePreview resume={previewResume} compact showMetaBar={false} />
              </div>

              <div className="space-y-1.5 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-base">{tpl.name}</h2>
                  {tpl.atsSafe ? (
                    <Badge tone="emerald">
                      <ShieldCheck className="h-3 w-3" />
                      {en.templates.atsSafe}
                    </Badge>
                  ) : (
                    <Badge tone="amber">
                      <AlertTriangle className="h-3 w-3" />
                      {en.templates.styled}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {tpl.description}
                </p>
                <p className="text-[11px] font-medium text-zinc-500">
                  Best for: {tpl.bestFor}
                </p>
                {!tpl.atsSafe && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-400">
                    {en.templates.styledNote}
                  </p>
                )}
              </div>

              <Button
                variant={isActive ? "secondary" : "primary"}
                size="sm"
                className="w-full"
                onClick={() => {
                  setTemplate(tpl.id);
                  pushToast(`Switched template to ${tpl.name}.`, "success");
                  router.push("/workspace");
                }}
              >
                {isActive && <Check className="h-3.5 w-3.5" />}
                {isActive ? en.templates.activeTemplate : en.templates.useTemplate}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
