/**
 * Satu-satunya pintu ikon di aplikasi (Desember 2026).
 *
 * Sebelumnya setiap layar mengimpor lucide-react langsung: ikon garis tipis
 * satu warna yang terasa "biasa saja". Sekarang bentuknya Phosphor (lisensi
 * MIT) dengan bobot duotone: garis ditambah isian lembut 20 % dari warna yang
 * sama, jadi ubin ikon terlihat lebih berisi tanpa warna tambahan.
 *
 * Nama ekspornya sengaja tetap nama Lucide (ArrowRight, Flame, Zap, ...),
 * jadi berkas lain cukup mengganti baris import-nya.
 *
 * Kenapa bentuknya disimpan sendiri (ikon-bentuk.ts), bukan memakai paket
 * @phosphor-icons/react: tiap ikon di paket itu membawa enam bobot sekaligus,
 * dan 133 ikon kami menambah 391 KB JavaScript ke setiap halaman. Di sini
 * hanya bobot yang dipakai yang ikut, sekitar 70 KB.
 *
 * Menambah ikon:
 *   1. tulis barisnya di bawah, mis. `export const Rocket = duo("Rocket", "Rocket");`
 *      (argumen pertama nama Phosphor, lihat phosphoricons.com);
 *   2. jalankan `npm run ikon` untuk menulis ulang ikon-bentuk.ts.
 *
 * Aturan bobot:
 *   - duotone  bawaan untuk ikon bermakna (fitur, kategori, status).
 *   - bold     untuk glif kecil penunjuk arah dan aksi (panah, caret, X, +,
 *              centang): di 14-16 px isian duotone membuatnya buram.
 *   - fill     kalau pemanggil menulis fill="currentColor" (gaya Lucide untuk
 *              ikon pejal) atau weight="fill". Hanya tersedia untuk ikon di
 *              JUGA_PEJAL; ikon lain jatuh ke bobot bawaannya.
 *   - bold     juga kalau pemanggil menulis strokeWidth >= 2.5.
 *
 * Tanpa React context dan tanpa "use client", jadi bisa dipakai komponen
 * server maupun klien.
 */

import type { ComponentType, SVGProps } from "react";
import { BENTUK, type Bobot } from "@/components/ikon-bentuk";

/** Ikon yang juga butuh bobot fill di samping bobot bawaannya. Dibaca npm run ikon. */
export const JUGA_PEJAL = new Set(["Star", "Flame", "Zap", "Play"]);

export type IkonProps = Omit<SVGProps<SVGSVGElement>, "ref" | "fill" | "strokeWidth"> & {
  /** Gaya Lucide: fill="currentColor" berarti ikon pejal (bobot fill). */
  fill?: string;
  /** Gaya Lucide: 2.5 ke atas berarti garis tebal (bobot bold). */
  strokeWidth?: number | string;
  size?: number | string;
  weight?: Bobot;
};

export type IkonKomponen = ComponentType<IkonProps>;

type NamaBentuk = keyof typeof BENTUK;

function buat(nama: NamaBentuk, bawaan: Bobot, label: string): IkonKomponen {
  const bentuk: Partial<Record<Bobot, readonly (readonly [string, number?])[]>> = BENTUK[nama];
  function IkonNavika({ fill, strokeWidth, weight, size = 24, ...sisa }: IkonProps) {
    const pejal = fill !== undefined && fill !== "none";
    const tebal = strokeWidth !== undefined && Number(strokeWidth) >= 2.5;
    const minta = weight ?? (pejal ? "fill" : tebal ? "bold" : bawaan);
    const jalur = bentuk[minta] ?? bentuk[bawaan] ?? [];
    // Sama dengan Lucide: dekoratif kecuali diberi label.
    const tersembunyi = sisa["aria-label"] || sisa.role ? undefined : true;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 256 256"
        width={size}
        height={size}
        fill="currentColor"
        aria-hidden={tersembunyi}
        {...sisa}
      >
        {jalur.map(([d, opasitas], i) => (
          <path key={i} d={d} opacity={opasitas} />
        ))}
      </svg>
    );
  }
  IkonNavika.displayName = `Ikon(${label})`;
  return IkonNavika;
}

const duo = (n: NamaBentuk, label: string) => buat(n, "duotone", label);
const glif = (n: NamaBentuk, label: string) => buat(n, "bold", label);
const pejal = (n: NamaBentuk, label: string) => buat(n, "fill", label);

// ── glif: arah dan aksi ─────────────────────────────────────────────────────
export const ArrowLeft = glif("ArrowLeft", "ArrowLeft");
export const ArrowRight = glif("ArrowRight", "ArrowRight");
export const ArrowUpRight = glif("ArrowUpRight", "ArrowUpRight");
export const Check = glif("Check", "Check");
export const ChevronDown = glif("CaretDown", "ChevronDown");
export const ChevronRight = glif("CaretRight", "ChevronRight");
export const ChevronUp = glif("CaretUp", "ChevronUp");
export const ChevronsRight = glif("CaretDoubleRight", "ChevronsRight");
export const ChevronsUpDown = glif("CaretUpDown", "ChevronsUpDown");
export const CornerUpLeft = glif("ArrowBendUpLeft", "CornerUpLeft");
export const ExternalLink = glif("ArrowSquareOut", "ExternalLink");
export const Menu = glif("List", "Menu");
export const Plus = glif("Plus", "Plus");
export const Undo2 = glif("ArrowUUpLeft", "Undo2");
export const X = glif("X", "X");
export const Link2 = glif("Link", "Link2");

// ── ikon bermakna: duotone ──────────────────────────────────────────────────
export const Activity = duo("Pulse", "Activity");
export const AlertCircle = duo("WarningCircle", "AlertCircle");
export const Award = duo("Medal", "Award");
export const BadgeCheck = duo("SealCheck", "BadgeCheck");
export const BadgeDollarSign = duo("CurrencyCircleDollar", "BadgeDollarSign");
export const BarChart3 = duo("ChartBar", "BarChart3");
export const BookMarked = duo("BookBookmark", "BookMarked");
export const BookOpen = duo("BookOpen", "BookOpen");
export const BookOpenCheck = duo("BookOpenText", "BookOpenCheck");
export const Bookmark = duo("BookmarkSimple", "Bookmark");
// Tersimpan: penanda pejal, supaya bedanya dengan "belum" jelas tanpa warna.
export const BookmarkCheck = pejal("BookmarkSimple", "BookmarkCheck");
export const BookmarkPlus = duo("BookmarkSimple", "BookmarkPlus");
export const Box = duo("Package", "Box");
export const Brain = duo("Brain", "Brain");
export const BriefcaseBusiness = duo("Briefcase", "BriefcaseBusiness");
export const Bug = duo("Bug", "Bug");
export const Building = duo("Building", "Building");
export const Building2 = duo("Buildings", "Building2");
export const Calculator = duo("Calculator", "Calculator");
export const CalendarCheck = duo("CalendarCheck", "CalendarCheck");
export const CalendarClock = duo("CalendarDots", "CalendarClock");
export const CalendarDays = duo("Calendar", "CalendarDays");
export const CalendarRange = duo("CalendarBlank", "CalendarRange");
export const ChartNoAxesColumn = duo("ChartBar", "ChartNoAxesColumn");
export const ChartNoAxesColumnIncreasing = duo("ChartBar", "ChartNoAxesColumnIncreasing");
export const Circle = duo("Circle", "Circle");
export const CircleCheck = duo("CheckCircle", "CircleCheck");
export const CircleDollarSign = duo("CurrencyCircleDollar", "CircleDollarSign");
export const CircleHelp = duo("Question", "CircleHelp");
export const ClipboardCheck = duo("ClipboardText", "ClipboardCheck");
export const ClipboardList = duo("ClipboardText", "ClipboardList");
export const Clock = duo("Clock", "Clock");
export const Cloud = duo("Cloud", "Cloud");
export const Compass = duo("Compass", "Compass");
export const ConciergeBell = duo("CallBell", "ConciergeBell");
export const Copy = duo("Copy", "Copy");
export const Crown = duo("Crown", "Crown");
export const DatabaseZap = duo("Database", "DatabaseZap");
export const Dna = duo("Dna", "Dna");
// Soft skill yang perlu dikembangkan (lawan dari Dna di Skill Gap).
export const DnaOff = duo("TrendUp", "DnaOff");
export const Eye = duo("Eye", "Eye");
export const EyeOff = duo("EyeSlash", "EyeOff");
export const FileBadge = duo("Certificate", "FileBadge");
export const FileClock = duo("ClockCountdown", "FileClock");
export const FileSearch = duo("FileMagnifyingGlass", "FileSearch");
export const FileStack = duo("Files", "FileStack");
export const FileText = duo("FileText", "FileText");
export const Flame = duo("Fire", "Flame");
export const FlaskConical = duo("Flask", "FlaskConical");
export const Gauge = duo("Gauge", "Gauge");
export const Gift = duo("Gift", "Gift");
export const GitBranch = duo("GitBranch", "GitBranch");
export const Globe = duo("Globe", "Globe");
export const GraduationCap = duo("GraduationCap", "GraduationCap");
export const Hammer = duo("Hammer", "Hammer");
export const Handshake = duo("Handshake", "Handshake");
export const HeartHandshake = duo("HandHeart", "HeartHandshake");
export const History = duo("ClockCounterClockwise", "History");
export const Home = duo("House", "Home");
export const Hotel = duo("Bed", "Hotel");
export const Hourglass = duo("Hourglass", "Hourglass");
export const House = duo("House", "House");
export const Info = duo("Info", "Info");
export const Landmark = duo("Bank", "Landmark");
export const Layers = duo("Stack", "Layers");
export const LayoutDashboard = duo("SquaresFour", "LayoutDashboard");
export const LifeBuoy = duo("Lifebuoy", "LifeBuoy");
export const Lightbulb = duo("Lightbulb", "Lightbulb");
export const LineChart = duo("ChartLine", "LineChart");
export const ListChecks = duo("ListChecks", "ListChecks");
// Pemutar: duotone memberi lintasan cincin samar di belakang busurnya.
export const Loader2 = duo("CircleNotch", "Loader2");
export const Lock = duo("Lock", "Lock");
export const LogOut = duo("SignOut", "LogOut");
export const Mail = duo("Envelope", "Mail");
export const MailSearch = duo("EnvelopeOpen", "MailSearch");
export const MailX = duo("BellSlash", "MailX");
export const Map = duo("MapTrifold", "Map");
export const Medal = duo("Medal", "Medal");
export const Megaphone = duo("Megaphone", "Megaphone");
export const MessageCircle = duo("ChatCircle", "MessageCircle");
export const MessageCircleQuestion = duo("ChatCircleDots", "MessageCircleQuestion");
export const MessagesSquare = duo("Chats", "MessagesSquare");
export const NotebookPen = duo("NotePencil", "NotebookPen");
export const NotepadText = duo("Notepad", "NotepadText");
export const Palette = duo("Palette", "Palette");
export const Palmtree = duo("TreePalm", "Palmtree");
export const PartyPopper = duo("Confetti", "PartyPopper");
export const PieChart = duo("ChartPie", "PieChart");
export const Play = duo("Play", "Play");
export const Presentation = duo("Presentation", "Presentation");
export const Printer = duo("Printer", "Printer");
export const Puzzle = duo("PuzzlePiece", "Puzzle");
export const RefreshCw = glif("ArrowsClockwise", "RefreshCw");
export const Repeat2 = glif("Repeat", "Repeat2");
export const RotateCcw = glif("ArrowCounterClockwise", "RotateCcw");
export const RotateCw = glif("ArrowClockwise", "RotateCw");
export const Route = duo("Path", "Route");
export const Save = duo("FloppyDisk", "Save");
export const ScanEye = duo("Scan", "ScanEye");
export const ScanSearch = duo("MagnifyingGlassPlus", "ScanSearch");
export const ScrollText = duo("Scroll", "ScrollText");
export const Search = duo("MagnifyingGlass", "Search");
export const Send = duo("PaperPlaneRight", "Send");
export const Settings2 = duo("GearSix", "Settings2");
export const ShieldAlert = duo("ShieldWarning", "ShieldAlert");
export const ShieldCheck = duo("ShieldCheck", "ShieldCheck");
export const Shuffle = glif("Shuffle", "Shuffle");
export const Sigma = duo("Sigma", "Sigma");
export const SlidersHorizontal = duo("SlidersHorizontal", "SlidersHorizontal");
export const Sparkles = duo("Sparkle", "Sparkles");
export const Star = duo("Star", "Star");
export const Target = duo("Target", "Target");
export const ThumbsUp = duo("ThumbsUp", "ThumbsUp");
export const Timer = duo("Timer", "Timer");
export const TimerReset = duo("ClockCounterClockwise", "TimerReset");
export const Trash2 = duo("Trash", "Trash2");
export const TrendingUp = duo("TrendUp", "TrendingUp");
export const TriangleAlert = duo("Warning", "TriangleAlert");
export const Trophy = duo("Trophy", "Trophy");
export const UserPlus = duo("UserPlus", "UserPlus");
export const UserRound = duo("User", "UserRound");
export const UserRoundCog = duo("UserGear", "UserRoundCog");
export const UserX = duo("UserMinus", "UserX");
export const Users = duo("Users", "Users");
export const UsersRound = duo("UsersThree", "UsersRound");
export const Wallet = duo("Wallet", "Wallet");
export const Zap = duo("Lightning", "Zap");
export const ZoomIn = duo("MagnifyingGlassPlus", "ZoomIn");
