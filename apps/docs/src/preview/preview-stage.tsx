"use client";

import {
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
  useState,
  useSyncExternalStore,
} from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  previewFileToDataUrl,
  ReadmeMode,
  readmeDisplayFilename,
} from "@/src/codegen/readme-mode";
import type {
  PreviewFile,
  PreviewOutputFormat,
  PreviewResponse,
} from "./types";

/** Intrinsic card size. Display follows the available space. */
export const CARD_WIDTH = 480;
export const CARD_HEIGHT = 160;

export const PREVIEW_STAGE_TABS = ["layout", "readme"] as const;
export type PreviewStageTab = (typeof PREVIEW_STAGE_TABS)[number];

export const REDUCED_MOTION_NOTICE =
  "Reduced motion is enabled. Animated previews are paused.";

const ARCHIVE_MIME =
  /(?:application|multipart)\/(?:x-)?zip(?:-compressed)?|\+zip$/i;
const ARCHIVE_NAME = /\.zip$/i;
const DARK_SUFFIX = "-dark";

const PREVIEW_STAGE_CSS = `
[data-slot="preview-stage"] {
  display: grid;
  min-width: 0;
  gap: 0.75rem;
}
[data-slot="preview-pair"] {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
[data-slot="preview-pair"] > figure {
  width: min(100%, ${CARD_WIDTH}px);
  min-width: 0;
  margin: 0;
}
[data-slot="preview-card-frame"] {
  width: 100%;
  aspect-ratio: ${CARD_WIDTH} / ${CARD_HEIGHT};
  border-radius: 0.375rem;
  overflow: hidden;
  background: var(--color-fd-muted);
}
[data-slot="preview-card-frame"] img {
  display: block;
  width: 100%;
  height: auto;
}
[data-slot="preview-pair"] figcaption,
[data-slot="preview-status"],
[data-slot="preview-stage"] [data-slot="readme-mode-file"],
[data-slot="reduced-motion-notice"] {
  margin: 0.25rem 0 0;
  font-size: 0.75rem;
  overflow-wrap: anywhere;
  color: var(--color-fd-muted-foreground);
}
[data-slot="preview-widget-picker"] {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.875rem;
}
[data-slot="preview-widget-picker"] select {
  max-width: 100%;
  padding: 0.25rem 0.5rem;
  border: 1px solid var(--color-fd-border);
  border-radius: 0.375rem;
  background: var(--color-fd-background);
}
[data-slot="preview-downloads"] {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.875rem;
  overflow-wrap: anywhere;
}
[data-slot="preview-stage"] :is(button, select, a):focus-visible {
  outline: 2px solid var(--color-fd-ring, currentColor);
  outline-offset: 2px;
}
`;

export type ReadmeModeSlotProps = {
  files: readonly PreviewFile[];
};

export type ReadmeModeComponent = ComponentType<ReadmeModeSlotProps>;

export type PreviewStageProps = {
  files?: readonly PreviewFile[];
  response?: PreviewResponse;
  loading?: boolean;
  output_pair?: boolean;
  format?: PreviewOutputFormat;
  /** Animated WebP (GIF and APNG are always animated). */
  motion?: boolean;
  reducedMotion?: boolean;
  tab?: PreviewStageTab;
  onTabChange?: (tab: PreviewStageTab) => void;
  readmeMode?: ReadmeModeComponent | null;
  className?: string;
};

export function isMotionFormat(
  format: PreviewOutputFormat,
  motion = false,
): boolean {
  return format === "gif" || format === "apng" || (format === "webp" && motion);
}

export function fileIsMotion(
  file: PreviewFile,
  format: PreviewOutputFormat,
  motion = false,
): boolean {
  if (file.animated !== undefined) {
    return file.animated;
  }
  const mime = file.mime.split(";")[0]?.trim().toLowerCase();
  return (
    mime === "image/gif" ||
    mime === "image/apng" ||
    /\.(gif|apng)$/i.test(file.filename) ||
    (mime === "image/png" && format === "apng") ||
    (mime === "image/webp" && format === "webp" && motion)
  );
}

export function isZipPreviewFile(file: PreviewFile): boolean {
  const mime = file.mime.split(";")[0]?.trim() ?? "";
  return ARCHIVE_MIME.test(mime) || ARCHIVE_NAME.test(file.filename);
}

export function prefersReducedMotion(
  media: { matchMedia?: (query: string) => MediaQueryList } = globalThis,
): boolean {
  return (
    media.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
}

function subscribeReducedMotion(onStoreChange: () => void): () => void {
  if (typeof globalThis.matchMedia !== "function") {
    return () => {};
  }
  const query = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onStoreChange);
  return () => query.removeEventListener("change", onStoreChange);
}

function reducedMotionServerSnapshot(): boolean {
  return false;
}

export function visiblePreviewFiles(
  files: readonly PreviewFile[],
): PreviewFile[] {
  return files.filter((file) => !isZipPreviewFile(file));
}

function isDarkPairMember(file: PreviewFile, pair: boolean): boolean {
  return pair && file.id.endsWith(DARK_SUFFIX);
}

export function groupPreviewFiles(
  files: readonly PreviewFile[],
  pair: boolean,
): Map<string, PreviewFile[]> {
  const groups = new Map<string, PreviewFile[]>();
  for (const file of visiblePreviewFiles(files)) {
    const isDark = isDarkPairMember(file, pair);
    const id = isDark ? file.id.slice(0, -DARK_SUFFIX.length) : file.id;
    const group = groups.get(id) ?? [];
    // Match the stable light/dark output order, including a response containing only a dark member.
    if (isDark) {
      group.push(file);
    } else {
      group.unshift(file);
    }
    groups.set(id, group);
  }
  return groups;
}

function PairRow({ pair, children }: { pair: boolean; children: ReactNode }) {
  return (
    <div data-slot="preview-pair" data-output-pair={pair ? "true" : "false"}>
      {children}
    </div>
  );
}

function CardFrame({ children }: { children: ReactNode }) {
  return (
    <div
      data-slot="preview-card-frame"
      data-card-width={CARD_WIDTH}
      data-card-height={CARD_HEIGHT}
    >
      {children}
    </div>
  );
}

function PreviewLoading({ pair }: { pair: boolean }) {
  return (
    <PairRow pair={pair}>
      {(pair ? ["Light", "Dark"] : ["Preview"]).map((caption) => (
        <figure key={caption} data-slot="preview-skeleton" role="status">
          <CardFrame>
            <Skeleton className="h-full w-full motion-reduce:animate-none" />
          </CardFrame>
          <figcaption>Loading {caption.toLowerCase()}</figcaption>
        </figure>
      ))}
    </PairRow>
  );
}

function PreviewCard({
  file,
  pair,
  layout = false,
}: {
  file: PreviewFile;
  pair: boolean;
  layout?: boolean;
}) {
  const filename = readmeDisplayFilename(file);
  const polarity = isDarkPairMember(file, pair) ? "Dark" : "Light";
  const caption = pair ? `${polarity} · ${filename}` : filename;
  const source = layout
    ? file.layoutBytesBase64 &&
      `data:image/png;base64,${file.layoutBytesBase64}`
    : previewFileToDataUrl(file);
  return (
    <figure
      data-slot={layout ? "preview-wasm" : "preview-card"}
      data-wasm={layout && source ? "rendered" : undefined}
      data-file-id={file.id}
    >
      {source ? (
        <CardFrame>
          <img
            alt={layout ? `Layout of ${caption}` : caption}
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            src={source}
            decoding="async"
          />
        </CardFrame>
      ) : (
        <p data-slot="preview-status" role="status">
          Layout preview unavailable.
        </p>
      )}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export function ReadmeModeSlot({ files }: ReadmeModeSlotProps) {
  return <ReadmeMode files={files} />;
}

function handleTabKeys(event: KeyboardEvent<HTMLDivElement>) {
  if (!(event.target instanceof HTMLButtonElement)) {
    return;
  }
  const tabs = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
  ];
  const index = tabs.indexOf(event.target);
  if (index < 0) {
    return;
  }
  let next: number;
  switch (event.key) {
    case "ArrowLeft":
      next = (index + tabs.length - 1) % tabs.length;
      break;
    case "ArrowRight":
      next = (index + 1) % tabs.length;
      break;
    case "Home":
      next = 0;
      break;
    case "End":
      next = tabs.length - 1;
      break;
    default:
      return;
  }
  event.preventDefault();
  tabs[next]?.focus();
  tabs[next]?.click();
}

/** Playground stage receiving WASM layout and baked output from one fixture or live response. */
export function PreviewStage({
  files,
  response,
  loading = false,
  output_pair = false,
  format = "svg",
  motion = false,
  reducedMotion: reducedMotionProp,
  tab,
  onTabChange,
  readmeMode: ReadmeModeView = ReadmeMode,
  className,
}: PreviewStageProps) {
  const groups = groupPreviewFiles(files ?? response?.files ?? [], output_pair);
  const [selectedId, setSelectedId] = useState<string>();
  const selected =
    selectedId && groups.has(selectedId)
      ? selectedId
      : groups.keys().next().value;
  const selectedFiles =
    selected === undefined ? [] : (groups.get(selected) ?? []);
  const reducedFromMedia = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    reducedMotionServerSnapshot,
  );
  const reduced = reducedMotionProp ?? reducedFromMedia;
  const readmeFiles = reduced
    ? selectedFiles.filter((file) => !fileIsMotion(file, format, motion))
    : selectedFiles;

  return (
    <>
      <style href="profile-bits-preview-stage" precedence="default">
        {PREVIEW_STAGE_CSS}
      </style>
      <section
        data-slot="preview-stage"
        data-loading={loading ? "true" : "false"}
        data-output-pair={output_pair ? "true" : "false"}
        data-reduced-motion={reduced ? "true" : "false"}
        data-card-width={CARD_WIDTH}
        data-card-height={CARD_HEIGHT}
        aria-busy={loading}
        className={cn(className)}
      >
        {groups.size > 1 ? (
          <label data-slot="preview-widget-picker">
            Widget
            <select
              value={selected}
              disabled={loading}
              onChange={(event) => setSelectedId(event.currentTarget.value)}
            >
              {[...groups.keys()].map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <Tabs
          defaultValue="layout"
          value={tab}
          onValueChange={(value) => {
            if (value === "layout" || value === "readme") {
              onTabChange?.(value);
            }
          }}
        >
          <TabsList aria-label="Preview mode" onKeyDown={handleTabKeys}>
            <TabsTrigger value="layout">Layout</TabsTrigger>
            <TabsTrigger value="readme">README</TabsTrigger>
          </TabsList>
          <TabsContent value="layout" data-slot="preview-layout">
            {loading ? (
              <PreviewLoading pair={output_pair} />
            ) : selectedFiles.length > 0 ? (
              <PairRow pair={output_pair}>
                {selectedFiles.map((file) => (
                  <PreviewCard
                    key={file.id}
                    file={file}
                    pair={output_pair}
                    layout
                  />
                ))}
              </PairRow>
            ) : (
              <p data-slot="preview-status" role="status">
                Generate a preview to see the layout.
              </p>
            )}
          </TabsContent>
          <TabsContent value="readme">
            {loading ? (
              <PreviewLoading pair={output_pair} />
            ) : ReadmeModeView ? (
              <ReadmeModeView files={readmeFiles} />
            ) : (
              <PairRow pair={output_pair}>
                {readmeFiles.map((file) => (
                  <PreviewCard key={file.id} file={file} pair={output_pair} />
                ))}
              </PairRow>
            )}
          </TabsContent>
        </Tabs>
        {!loading && readmeFiles.length > 0 ? (
          <ul data-slot="preview-downloads" aria-label="Preview files">
            {readmeFiles.map((file) => (
              <li key={file.id}>
                <a
                  href={previewFileToDataUrl(file)}
                  download={readmeDisplayFilename(file)}
                >
                  Download {readmeDisplayFilename(file)}
                </a>
              </li>
            ))}
          </ul>
        ) : null}
        {reduced ? (
          <p data-slot="reduced-motion-notice" role="status">
            {REDUCED_MOTION_NOTICE}
          </p>
        ) : null}
      </section>
    </>
  );
}
