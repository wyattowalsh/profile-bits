import type { ReactElement } from "react";
import { Sample as AreaSample } from "./samples/Area";
import { Sample as AspectSample } from "./samples/Aspect";
import { Sample as AvatarStackSample } from "./samples/AvatarStack";
import { Sample as AxisSample } from "./samples/Axis";
import { Sample as BarChartSample } from "./samples/BarChart";
import { Sample as BleedSample } from "./samples/Bleed";
import { Sample as BracketSample } from "./samples/Bracket";
import { Sample as BulletSample } from "./samples/Bullet";
import { Sample as CalendarSample } from "./samples/Calendar";
import { Sample as CaptionSample } from "./samples/Caption";
import { Sample as CenterBoxSample } from "./samples/CenterBox";
import { Sample as ChecklistSample } from "./samples/Checklist";
import { Sample as CheckMarkSample } from "./samples/CheckMark";
import { Sample as ClusterSample } from "./samples/Cluster";
import { Sample as CodeSample } from "./samples/Code";
import { Sample as DeltaSample } from "./samples/Delta";
import { Sample as DiffLinesSample } from "./samples/DiffLines";
import { Sample as DotPlotSample } from "./samples/DotPlot";
import { Sample as EyebrowSample } from "./samples/Eyebrow";
import { Sample as FileTreeSample } from "./samples/FileTree";
import { Sample as FlagSample } from "./samples/Flag";
import { Sample as FractionSample } from "./samples/Fraction";
import { Sample as FunnelSample } from "./samples/Funnel";
import { Sample as GaugeSample } from "./samples/Gauge";
import { Sample as HashTextSample } from "./samples/HashText";
import { Sample as HeatStripSample } from "./samples/HeatStrip";
import { Sample as HistogramSample } from "./samples/Histogram";
import { Sample as InsetSample } from "./samples/Inset";
import { Sample as KbdSample } from "./samples/Kbd";
import { Sample as LegendSample } from "./samples/Legend";
import { Sample as MarkerSample } from "./samples/Marker";
import { Sample as MonoSample } from "./samples/Mono";
import { Sample as OrbitSample } from "./samples/Orbit";
import { Sample as PercentLabelSample } from "./samples/PercentLabel";
import { Sample as PieSample } from "./samples/Pie";
import { Sample as PresenceSample } from "./samples/Presence";
import { Sample as QuartileSample } from "./samples/Quartile";
import { Sample as QuoteSample } from "./samples/Quote";
import { Sample as RadarSample } from "./samples/Radar";
import { Sample as RankSample } from "./samples/Rank";
import { Sample as RatingSample } from "./samples/Rating";
import { Sample as RingSample } from "./samples/Ring";
import { Sample as SkeletonSample } from "./samples/Skeleton";
import { Sample as SlopeSample } from "./samples/Slope";
import { Sample as SpacerSample } from "./samples/Spacer";
import { Sample as SparkbarSample } from "./samples/Sparkbar";
import { Sample as SparklineSample } from "./samples/Sparkline";
import { Sample as SplitPaneSample } from "./samples/SplitPane";
import { Sample as StackedBarSample } from "./samples/StackedBar";
import { Sample as StampSample } from "./samples/Stamp";
import { Sample as StepsSample } from "./samples/Steps";
import { Sample as SwatchSample } from "./samples/Swatch";
import { Sample as TableSample } from "./samples/Table";
import { Sample as ThresholdSample } from "./samples/Threshold";
import { Sample as TimelineSample } from "./samples/Timeline";
import { Sample as TrendArrowSample } from "./samples/TrendArrow";
import { Sample as WaffleSample } from "./samples/Waffle";
import { Sample as WaveformSample } from "./samples/Waveform";
import { Sample as WellSample } from "./samples/Well";
import { Sample as WrapSample } from "./samples/Wrap";

export const standaloneBitSamples: Readonly<
  Record<string, (() => ReactElement) | undefined>
> = Object.assign(Object.create(null), {
  Area: AreaSample,
  Aspect: AspectSample,
  AvatarStack: AvatarStackSample,
  Axis: AxisSample,
  BarChart: BarChartSample,
  Bleed: BleedSample,
  Bracket: BracketSample,
  Bullet: BulletSample,
  Calendar: CalendarSample,
  Caption: CaptionSample,
  CenterBox: CenterBoxSample,
  CheckMark: CheckMarkSample,
  Checklist: ChecklistSample,
  Cluster: ClusterSample,
  Code: CodeSample,
  Delta: DeltaSample,
  DiffLines: DiffLinesSample,
  DotPlot: DotPlotSample,
  Eyebrow: EyebrowSample,
  FileTree: FileTreeSample,
  Flag: FlagSample,
  Fraction: FractionSample,
  Funnel: FunnelSample,
  Gauge: GaugeSample,
  HashText: HashTextSample,
  HeatStrip: HeatStripSample,
  Histogram: HistogramSample,
  Inset: InsetSample,
  Kbd: KbdSample,
  Legend: LegendSample,
  Marker: MarkerSample,
  Mono: MonoSample,
  Orbit: OrbitSample,
  PercentLabel: PercentLabelSample,
  Pie: PieSample,
  Presence: PresenceSample,
  Quartile: QuartileSample,
  Quote: QuoteSample,
  Radar: RadarSample,
  Rank: RankSample,
  Rating: RatingSample,
  Ring: RingSample,
  Skeleton: SkeletonSample,
  Slope: SlopeSample,
  Spacer: SpacerSample,
  Sparkbar: SparkbarSample,
  Sparkline: SparklineSample,
  SplitPane: SplitPaneSample,
  StackedBar: StackedBarSample,
  Stamp: StampSample,
  Steps: StepsSample,
  Swatch: SwatchSample,
  Table: TableSample,
  Threshold: ThresholdSample,
  Timeline: TimelineSample,
  TrendArrow: TrendArrowSample,
  Waffle: WaffleSample,
  Waveform: WaveformSample,
  Well: WellSample,
  Wrap: WrapSample,
});
