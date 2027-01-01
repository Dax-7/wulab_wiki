import { atom, useAtom } from "jotai";
import type { ReactNode } from "react";
import { currentPageEditModeAtom } from "@/features/editor/atoms/editor-atoms";

export const Feature = {
  ACCESS_OVERVIEW: "ACCESS_OVERVIEW",
  AI: "AI",
  ANALYTICS: "ANALYTICS",
  API_KEYS: "API_KEYS",
  ATTACHMENT_INDEXING: "ATTACHMENT_INDEXING",
  AUDIT_LOGS: "AUDIT_LOGS",
  BASES: "BASES",
  BASE_TIMELINE: "BASE_TIMELINE",
  CONFLUENCE_IMPORT: "CONFLUENCE_IMPORT",
  DOCX_EXPORT: "DOCX_EXPORT",
  DOCX_IMPORT: "DOCX_IMPORT",
  HTML_BLOCKS: "HTML_BLOCKS",
  INTEGRATIONS: "INTEGRATIONS",
  INTEGRATIONS_ADVANCED: "INTEGRATIONS_ADVANCED",
  PAGE_VERIFICATION: "PAGE_VERIFICATION",
  PDF_IMPORT: "PDF_IMPORT",
  PERSONAL_SPACES: "PERSONAL_SPACES",
  PUBLIC_SPACE_APPEARANCE: "PUBLIC_SPACE_APPEARANCE",
  SECURITY_SETTINGS: "SECURITY_SETTINGS",
  TEMPLATES: "TEMPLATES",
  WORKSPACE_ANALYTICS: "WORKSPACE_ANALYTICS",
} as const;
export type Feature = (typeof Feature)[keyof typeof Feature];

const community = { features: [] as string[], tier: "free", cloud: false };
export const entitlementAtom = atom(community);
export function useHasFeature(feature: string) {
  return useAtom(entitlementAtom)[0]?.features?.includes(feature) ?? false;
}
export const useUpgradeLabel = () => "";
export const useTrial = () => ({ isTrial: false, trialDaysLeft: 0 });
export const useExportDisabled = (_space?: string) => ({ exportDisabled: false, exportDisabledLabel: null });
export const usePrintBlockReason = () => null;
export const useAnalyticsDisabled = () => true;
export const canEditHtmlBlocksNow = () => false;
export const usePageEditMode = (_pageId?: string) => {
  const [editMode, changeEditMode] = useAtom(currentPageEditModeAtom);
  return { editMode, changeEditMode, isCheckingLock: false, isLocked: false, verificationUnavailable: false, retryingVerification: false, retryVerification: noop };
};

export const announcementBannersHeightAtom = atom(0);
export const HtmlBlockEditorProvider = ({ children }: { children: ReactNode; [key: string]: unknown }) => children;
export const HtmlBlockScopeProvider = HtmlBlockEditorProvider;
export const VERIFIED_STATUSES: string[] = [];
export type VerificationStatus = string;
export const useSearchTracking = () => ({ settle: noop, select: noop, close: noop });
export const useAiSearch = () => ({
  data: undefined, isPending: false, mutate: unavailable, reset: noop, error: undefined,
  streamingAnswer: "", streamingSources: [], clearStreaming: noop,
});
export const usePersonalSpaceQuery = (_enabled: boolean) => ({ data: undefined });
export const useBaseQuery = (_id?: string) => ({ data: undefined, isLoading: false, isError: false, isSuccess: false });

function noop(..._args: unknown[]) {}
function unavailable(..._args: unknown[]): never {
  throw new Error("This feature is unavailable in the community build.");
}

function Hidden(_props: Record<string, unknown>) {
  return null;
}
export const AiSearchResult = Hidden;
export const AnnouncementBanners = Hidden;
export const BasePageView = Hidden;
export const BaseTableSkeleton = Hidden;
export type BaseTemplate = "kanban" | "calendar" | "timeline" | "form";
export const BaseView = Hidden;
export const CreatePersonalSpaceModal = Hidden;
export const EditorAiMenu = Hidden;
export const GroupAccessModal = Hidden;
export const HtmlBlockIntegrationRow = Hidden;
export type IAuthProvider = Record<string, unknown>;
export type ILicenseInfo = { seatCount: number; seatLimitExceeded: boolean };
export type IPageVerificationInfo = Record<string, unknown>;
export const MemberAccessModal = Hidden;
export const MfaSettings = Hidden;
export const PageAnalyticsMenuItem = Hidden;
export const PageShareModal = Hidden;
export const PageVerificationMenuItem = Hidden;
export const PageVerificationModal = Hidden;
export const PosthogUser = Hidden;
export const SpaceExportToggle = Hidden;
export const SpacePublicSharingToggle = Hidden;
export const SpaceViewerCommentsToggle = Hidden;
export const SsoCloudSignup = Hidden;
export const SsoLogin = Hidden;
export const UpgradeBadge = Hidden;
export const getStatusLabel = unavailable;
export const getStatusTextClassName = unavailable;
export const hintVectorCache = noop;
export const refreshChangedProperties = noop;
export const refreshSystemPageProperties = noop;
export const useDisablePrint = noop;
export const watchHtmlBlockInsertion = noop;
