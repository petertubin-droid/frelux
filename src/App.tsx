import { BrowserRouter, Routes, Route } from "react-router-dom";
import { stripLocaleFromPathname } from "@/lib/i18n";
import BrandedLoader from "@/components/ui/BrandedLoader";
import { Sentry, isSentryActive } from "./instrument";

// Wrap Routes with Sentry router instrumentation for navigation tracing
// Falls back to plain Routes if Sentry is not configured
const SentryRoutes = isSentryActive()
  ? Sentry.withSentryReactRouterV7Routing(Routes)
  : Routes;

/**
 * Worldwide locale URLs: /es/, /fr/, /de/, /pt/, /ru/, /id/, /sw/,
 * /ar/, /hi/, /zh/ (and /en/) serve the whole app in that language.
 * The locale prefix is routed here - stripped from the pathname so
 * every existing route matches unchanged - while LanguageProvider
 * (URL locale wins) renders the page in the locale's language.
 */
function LegacySiteTrackerRedirect() {
  const { projectId } = useParams();
  return <Navigate to={`/diaspora-tracker/${projectId}`} replace />;
}

function LocaleAwareRoutes({ children }: { children: ReactNode }) {
  const location = useLocation();
  const stripped = stripLocaleFromPathname(location.pathname);
  if (stripped !== location.pathname) {
    return (
      <SentryRoutes
        location={{
          pathname: stripped,
          search: location.search,
          hash: location.hash,
        }}
      >
        {children}
      </SentryRoutes>
    );
  }
  return <SentryRoutes>{children}</SentryRoutes>;
}
import { useEffect, useState, lazy, Suspense, type ReactNode } from "react";
const PrintReturnHandler = lazy(
  () => import("@/components/documents/PrintReturnHandler"),
);
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useLocation } from "react-router-dom";
import MyProductsLegacyRedirect from "@/pages/marketplace/MyProductsLegacyRedirect";
import { AuthProvider } from "@/lib/auth";
import { MarketProvider } from "@/lib/international/market-context";
import { GlobalSettingsProvider } from "@/lib/settings/settings-store";
import { CreditsProvider } from "@/lib/credits-context";
import { ToastProvider } from "@/components/ui/Toast";
import { NotificationsProvider } from "@/lib/notifications/centre-context";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";

const MessageNotifier = lazy(
  () => import("@/components/notifications/MessageNotifier"),
);
const ServerNotificationSync = lazy(
  () => import("@/components/notifications/ServerNotificationSync"),
);
const AnalyticsScripts = lazy(() => import("@/components/AnalyticsScripts"));
const TrafficTracker = lazy(() => import("@/components/TrafficTracker"));
const AdBlockNotice = lazy(() =>
  import("@/components/ui/AdBlockNotice").then((m) => ({
    default: m.AdBlockNotice,
  })),
);
const CookieBanner = lazy(() =>
  import("@/components/ui/CookieBanner").then((m) => ({
    default: m.CookieBanner,
  })),
);
import Layout from "@/components/layout/Layout";
import { scrollToPageTop } from "@/lib/ux/scroll-to-top";
import EntryExperience, {
  hasEnteredBefore,
  markEntered,
} from "@/components/entry/EntryExperience";
const Home = lazy(() => import("@/pages/Home"));
const MarketLanding = lazy(() => import("@/pages/MarketLanding"));
const Colors = lazy(() => import("@/pages/Colors"));
const NotFound = lazy(() => import("@/pages/NotFound"));
const Login = lazy(() => import("@/pages/Login"));
const Register = lazy(() => import("@/pages/Register"));
import ErrorBoundary from "@/components/ErrorBoundary";
import RegistrationGate from "@/components/auth/RegistrationGate";
import TermsAcceptanceGate from "@/components/legal/TermsAcceptanceGate";
import { useWebVitals } from "@/lib/web-vitals";
import { useTypography } from "@/lib/useTypography";

// Lazy-loaded public pages for code splitting
const ColorDetail = lazy(() => import("@/pages/ColorDetail"));
const Learn = lazy(() => import("@/pages/learn/Learn"));
const MaterialPrices = lazy(() => import("@/pages/MaterialPrices"));
const PriceBook = lazy(() => import("@/pages/PriceBook"));
const Glossary = lazy(() => import("@/pages/Glossary"));
const Printables = lazy(() => import("@/pages/Printables"));
const UnitConverter = lazy(() => import("@/pages/UnitConverter"));
const ProjectSettings = lazy(() => import("@/pages/ProjectSettings"));
const UserGuide = lazy(() => import("@/pages/UserGuide"));
const PaintingCalculatorHub = lazy(
  () => import("@/pages/PaintingCalculatorHub"),
);
const ScreedingCalculatorHub = lazy(
  () => import("@/pages/ScreedingCalculatorHub"),
);
const PopCeilingCalculatorHub = lazy(
  () => import("@/pages/PopCeilingCalculatorHub"),
);
const TileCalculatorHub = lazy(() => import("@/pages/TileCalculatorHub"));
const WallpaperCalculator = lazy(() => import("@/pages/WallpaperCalculator"));
const FinishingCalculatorHub = lazy(
  () => import("@/pages/FinishingCalculatorHub"),
);
const ConstructionTools = lazy(() => import("@/pages/ConstructionTools"));
const AiColorAssistant = lazy(() => import("@/pages/AiColorAssistant"));
const Contact = lazy(() => import("@/pages/Contact"));
const Partners = lazy(() => import("@/pages/Partners"));
const EngineeringStandards = lazy(() => import("@/pages/EngineeringStandards"));
const About = lazy(() => import("@/pages/legal/About"));
const Editorial = lazy(() => import("@/pages/Editorial"));
const PrivacyPolicy = lazy(() => import("@/pages/legal/PrivacyPolicy"));
const Terms = lazy(() => import("@/pages/legal/Terms"));
const CookiePolicy = lazy(() => import("@/pages/legal/CookiePolicy"));
const Disclaimer = lazy(() => import("@/pages/legal/Disclaimer"));
const AiDisclaimer = lazy(() => import("@/pages/legal/AiDisclaimer"));
const DeveloperPortal = lazy(() => import("@/pages/DeveloperPortal"));
const DiasporaEscrow = lazy(() => import("@/pages/DiasporaEscrow"));
const MerchantMarketplaceApi = lazy(
  () => import("@/pages/MerchantMarketplaceApi"),
);
const DataResidencyCenter = lazy(
  () => import("@/pages/compliance/DataResidencyCenter"),
);
const OfflineSyncHub = lazy(() => import("@/pages/offline/OfflineSyncHub"));
const MarketplaceSeedingHub = lazy(
  () => import("@/pages/marketplace/MarketplaceSeedingHub"),
);
const LearnCategory = lazy(() => import("@/pages/learn/LearnCategory"));
const LearnArticle = lazy(() => import("@/pages/learn/LearnArticle"));
const LearnLibrary = lazy(() => import("@/pages/learn/LearnLibrary"));
const WallFinishingLibrary = lazy(
  () => import("@/pages/learn/WallFinishingLibrary"),
);
const WallFinishingArticle = lazy(
  () => import("@/pages/learn/WallFinishingArticle"),
);
const PaintColorDetail = lazy(() => import("@/pages/PaintColorDetail"));
const CompareColors = lazy(() => import("@/pages/CompareColors"));
const MyProjects = lazy(() => import("@/pages/MyProjects"));
const SharedProject = lazy(() => import("@/pages/SharedProject"));
const QuoteShare = lazy(() => import("@/pages/QuoteShare"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Profile = lazy(() => import("@/pages/Profile"));
const Pricing = lazy(() => import("@/pages/Pricing"));
const ConfirmSummary = lazy(() => import("@/pages/ConfirmSummary"));
const Verify = lazy(() => import("@/pages/Verify"));
const Metrics = lazy(() => import("@/pages/Metrics"));
const DataRequest = lazy(() => import("@/pages/legal/DataRequest"));
const BrandStudio = lazy(() => import("@/pages/BrandStudio"));
const DocumentStudio = lazy(() => import("@/pages/DocumentStudio"));
const BuildToRoofEstimator = lazy(() => import("@/pages/BuildToRoofEstimator"));
const MathematicalPlanElevation = lazy(
  () => import("@/pages/MathematicalPlanElevation"),
);
const TvConsoleCalculator = lazy(() => import("@/pages/TvConsoleCalculator"));
const TallBuildingCalculator = lazy(
  () => import("@/pages/TallBuildingCalculator"),
);
const ImageEstimator = lazy(() => import("@/pages/ImageEstimator"));
const VisualFinishingEstimator = lazy(
  () => import("@/pages/VisualFinishingEstimator"),
);
const StructuralCalculator = lazy(() => import("@/pages/StructuralCalculator"));
const ConcreteTakeoffPage = lazy(() => import("@/pages/ConcreteTakeoffPage"));
const FenceBlockCalculator = lazy(() => import("@/pages/FenceBlockCalculator"));
const WindowBlindsEstimator = lazy(
  () => import("@/pages/WindowBlindsEstimator"),
);
const GermanFloorCalculator = lazy(
  () => import("@/pages/GermanFloorCalculator"),
);
const EarthworksEstimator = lazy(() => import("@/pages/EarthworksEstimator"));
const RoofFramingEstimator = lazy(() => import("@/pages/RoofFramingEstimator"));
const TimberFrameEstimator = lazy(() => import("@/pages/TimberFrameEstimator"));
const JoineryMetalworkEstimator = lazy(
  () => import("@/pages/JoineryMetalworkEstimator"),
);
const SmartCalculator = lazy(() => import("@/pages/SmartCalculator"));
const FoundationCalculator = lazy(() => import("@/pages/FoundationCalculator"));
const ProjectTimeline = lazy(() => import("@/pages/ProjectTimeline"));
const ConstructionSequence = lazy(() => import("@/pages/ConstructionSequence"));
const ClientManagement = lazy(() => import("@/pages/ClientManagement"));
const QuotePipeline = lazy(() => import("@/pages/QuotePipeline"));
const EstimateAnalytics = lazy(() => import("@/pages/EstimateAnalytics"));
const ColorPreview = lazy(() => import("@/pages/ColorPreview"));
const StartBuilding = lazy(() => import("@/pages/StartBuilding"));
const StandaloneTakeoffPage = lazy(
  () => import("@/pages/StandaloneTakeoffPage"),
);
const BlueprintTakeoff = lazy(() => import("@/pages/BlueprintTakeoff"));

// Contractor experience pages
const ContractorProjects = lazy(
  () => import("@/pages/contractor/ContractorProjects"),
);
const ProjectWizard = lazy(
  () => import("@/components/contractor/ProjectWizard"),
);
const ProjectDashboard = lazy(
  () => import("@/pages/contractor/ProjectDashboard"),
);
const PredictiveAnalytics = lazy(
  () => import("@/pages/contractor/PredictiveAnalytics"),
);
const IotTelemetry = lazy(() => import("@/pages/contractor/IotTelemetry"));
const ComplianceStandards = lazy(
  () => import("@/pages/contractor/ComplianceStandards"),
);
const LogisticsBoard = lazy(
  () => import("@/components/procurement/LogisticsBoard"),
);
const AdminMaterialCatalog = lazy(
  () => import("@/pages/admin/AdminMaterialCatalog"),
);
const AdminTimelineTemplates = lazy(
  () => import("@/pages/admin/AdminTimelineTemplates"),
);
const AdminBoqTemplates = lazy(() => import("@/pages/admin/AdminBoqTemplates"));
const AdminQuotationSettings = lazy(
  () => import("@/pages/admin/AdminQuotationSettings"),
);
const AdminFeatureGates = lazy(() => import("@/pages/admin/AdminFeatureGates"));

// Admin pages, all lazy-loaded to keep the public bundle small
const AdminApiKeys = lazy(() => import("@/pages/admin/AdminApiKeys"));
const AdminTravelApprovals = lazy(
  () => import("@/pages/admin/AdminTravelApprovals"),
);
const AdminLogin = lazy(() => import("@/pages/admin/AdminLogin"));
const AdminLayout = lazy(() => import("@/components/admin/AdminLayout"));
const RequireAdmin = lazy(() => import("@/components/admin/RequireAdmin"));
const RequireSession = lazy(() => import("@/components/auth/RequireSession"));

const AdminOverview = lazy(() => import("@/pages/admin/AdminOverview"));
const AdminAIAssistant = lazy(() => import("@/pages/admin/AdminAIAssistant"));
const AdminEstimationConfig = lazy(
  () => import("@/pages/admin/AdminEstimationConfig"),
);
const AdminEstimationProducts = lazy(
  () => import("@/pages/admin/AdminEstimationProducts"),
);
const AdminMaintenanceProfiles = lazy(
  () => import("@/pages/admin/AdminMaintenanceProfiles"),
);
const AdminMacroTracker = lazy(() => import("@/pages/admin/AdminMacroTracker"));
const SupplierPortal = lazy(() => import("@/pages/marketplace/SupplierPortal"));
const AdminRegionalCostIndices = lazy(
  () => import("@/pages/admin/AdminRegionalCostIndices"),
);
const AdminSiteIntelligence = lazy(
  () => import("@/pages/admin/AdminSiteIntelligence"),
);

const SiteIntelligence = lazy(() => import("@/pages/SiteIntelligence"));

const DiasporaTracker = lazy(() => import("@/pages/DiasporaTracker"));

const DiasporaProject = lazy(() => import("@/pages/DiasporaProject"));

const DiasporaInvite = lazy(() => import("@/pages/DiasporaInvite"));

const AdminPriceIndex = lazy(() => import("@/pages/admin/AdminPriceIndex"));
const AdminCodeRegistry = lazy(() => import("@/pages/admin/AdminCodeRegistry"));
const AdminCarbonFactors = lazy(
  () => import("@/pages/admin/AdminCarbonFactors"),
);
const AdminThermalFactors = lazy(
  () => import("@/pages/admin/AdminThermalFactors"),
);
const AdminReuseFactors = lazy(() => import("@/pages/admin/AdminReuseFactors"));
const AdminCreditProfiles = lazy(
  () => import("@/pages/admin/AdminCreditProfiles"),
);
const AdminSolarPanels = lazy(() => import("@/pages/admin/AdminSolarPanels"));
const AdminConversationalPacks = lazy(
  () => import("@/pages/admin/AdminConversationalPacks"),
);
const AdminFieldSync = lazy(() => import("@/pages/admin/AdminFieldSync"));
const AdminCountVision = lazy(() => import("@/pages/admin/AdminCountVision"));
const AdminPlanStudio = lazy(() => import("@/pages/admin/AdminPlanStudio"));
const AdminPlanPresets = lazy(() => import("@/pages/admin/AdminPlanPresets"));
const AdminPlanPresetEditor = lazy(
  () => import("@/pages/admin/AdminPlanPresetEditor"),
);
const AdminSolarPrices = lazy(() => import("@/pages/admin/AdminSolarPrices"));
const AdminCashFlowTemplates = lazy(
  () => import("@/pages/admin/AdminCashFlowTemplates"),
);
const AdminLabourRates = lazy(() => import("@/pages/admin/AdminLabourRates"));
const AdminMarginPresets = lazy(
  () => import("@/pages/admin/AdminMarginPresets"),
);
const AdminDefects = lazy(() => import("@/pages/admin/AdminDefects"));
const AdminEstimationMaterials = lazy(
  () => import("@/pages/admin/AdminEstimationMaterials"),
);
const AdminEstimationPricing = lazy(
  () => import("@/pages/admin/AdminEstimationPricing"),
);
const AdminEstimationEstimates = lazy(
  () => import("@/pages/admin/AdminEstimationEstimates"),
);
const AdminLearningReview = lazy(
  () => import("@/pages/admin/AdminLearningReview"),
);
const AdminIntelligenceSources = lazy(
  () => import("@/pages/admin/AdminIntelligenceSources"),
);
const AdminIntelligenceDashboard = lazy(
  () => import("@/pages/admin/AdminIntelligenceDashboard"),
);
const AdminEstimationAudit = lazy(
  () => import("@/pages/admin/AdminEstimationAudit"),
);
const AdminEstimationProduction = lazy(
  () => import("@/pages/admin/AdminEstimationProduction"),
);
const AdminPaintEngineTest = lazy(
  () => import("@/pages/admin/AdminPaintEngineTest"),
);
const AdminRoofView = lazy(() => import("@/pages/admin/AdminRoofView"));
const AdminTyroleneConfig = lazy(
  () => import("@/pages/admin/AdminTyroleneConfig"),
);
const AdminPaintTypes = lazy(() => import("@/pages/admin/AdminPaintTypes"));
const AdminCoverageRates = lazy(
  () => import("@/pages/admin/AdminCoverageRates"),
);
const AdminPricing = lazy(() => import("@/pages/admin/AdminPricing"));
const AdminSubscriptionPricing = lazy(
  () => import("@/pages/admin/AdminSubscriptionPricing"),
);
const AdminTaxRules = lazy(() => import("@/pages/admin/AdminTaxRules"));
const AdminWebVitals = lazy(() => import("@/pages/admin/AdminWebVitals"));
const AdminPriceUpdater = lazy(() => import("@/pages/admin/AdminPriceUpdater"));
const AdminPriceScan = lazy(() => import("@/pages/admin/AdminPriceScan"));
const AdminMarketPrices = lazy(() => import("@/pages/admin/AdminMarketPrices"));
const AdminLabourSettings = lazy(
  () => import("@/pages/admin/AdminLabourSettings"),
);
const AdminColors = lazy(() => import("@/pages/admin/AdminColors"));
const AdminSettings = lazy(() => import("@/pages/admin/AdminSettings"));
const AdminCurrencySettings = lazy(
  () => import("@/pages/admin/AdminCurrencySettings"),
);
const AdminLegal = lazy(() => import("@/pages/admin/AdminLegal"));
const Feedback = lazy(() => import("@/pages/Feedback"));
const AdminFeedback = lazy(() => import("@/pages/admin/AdminFeedback"));
const AdminPriceSubmissions = lazy(
  () => import("@/pages/admin/AdminPriceSubmissions"),
);
const FeedbackBanner = lazy(() => import("@/components/FeedbackBanner"));
const AdminContactMessages = lazy(
  () => import("@/pages/admin/AdminContactMessages"),
);
const AdminMarketplaceRequests = lazy(
  () => import("@/pages/admin/AdminMarketplaceRequests"),
);
const AdminPartnershipInquiries = lazy(
  () => import("@/pages/admin/AdminPartnershipInquiries"),
);
const AdminAnalytics = lazy(() => import("@/pages/admin/AdminAnalytics"));
const AdminEngineStudio = lazy(() => import("@/pages/admin/AdminEngineStudio"));
const AdminSocialBrandCenter = lazy(
  () => import("@/pages/admin/AdminSocialBrandCenter"),
);
const AdminAiMonetization = lazy(
  () => import("@/pages/admin/AdminAiMonetization"),
);
const AdminAiSettings = lazy(() => import("@/pages/admin/AdminAiSettings"));
const AdminAds = lazy(() => import("@/pages/admin/AdminAds"));
const NetworkHub = lazy(() => import("@/pages/admin/NetworkHub"));
const AdminRewardedAccess = lazy(
  () => import("@/pages/admin/AdminRewardedAccess"),
);
const AdminBranding = lazy(() => import("@/pages/admin/AdminBranding"));
const AdminSeasonalDecor = lazy(
  () => import("@/pages/admin/AdminSeasonalDecor"),
);
const AdminHeaderImages = lazy(() => import("@/pages/admin/AdminHeaderImages"));
const AdminPdfBranding = lazy(() => import("@/pages/admin/AdminPdfBranding"));
const AdminScreedingMaterials = lazy(
  () => import("@/pages/admin/AdminScreedingMaterials"),
);
const AdminLearn = lazy(() => import("@/pages/admin/AdminLearn"));
const AdminTranslations = lazy(() => import("@/pages/admin/AdminTranslations"));
const AdminWallFinishingLibrary = lazy(
  () => import("@/pages/admin/AdminWallFinishingLibrary"),
);
const AdminMarkets = lazy(() => import("@/pages/admin/AdminMarkets"));
const AdminMarketIntelligence = lazy(
  () => import("@/pages/admin/AdminMarketIntelligence"),
);
const AdminListedMarkets = lazy(
  () => import("@/pages/admin/AdminListedMarkets"),
);
const SeoPerformance = lazy(() => import("@/pages/admin/SeoPerformance"));
const AdminEngineConfig = lazy(() => import("@/pages/admin/AdminEngineConfig"));
const AdminAiLearningAssistant = lazy(
  () => import("@/pages/admin/AdminAiLearningAssistant"),
);
const AdminConstructionDictionary = lazy(
  () => import("@/pages/admin/AdminConstructionDictionary"),
);
const AdminPopMaterials = lazy(() => import("@/pages/admin/AdminPopMaterials"));
const AdminTypography = lazy(() => import("@/pages/admin/AdminTypography"));

const AdminTileMaterials = lazy(
  () => import("@/pages/admin/AdminTileMaterials"),
);
const AdminMedia = lazy(() => import("@/pages/admin/AdminMedia"));
const AdminBroadcasts = lazy(() => import("@/pages/admin/AdminBroadcasts"));
const AdminSiteNotifications = lazy(
  () => import("@/pages/admin/AdminSiteNotifications"),
);
const AdminUsers = lazy(() => import("@/pages/admin/AdminUsers"));
const AdminGallery = lazy(() => import("@/pages/admin/AdminGallery"));
const AdminCaseStudies = lazy(() => import("@/pages/admin/AdminCaseStudies"));
const AdminTestimonials = lazy(() => import("@/pages/admin/AdminTestimonials"));
const AdminPaintComparison = lazy(
  () => import("@/pages/admin/AdminPaintComparison"),
);
const AdminMaterialPrices = lazy(
  () => import("@/pages/admin/AdminMaterialPrices"),
);
const AdminSurfaceConditions = lazy(
  () => import("@/pages/admin/AdminSurfaceConditions"),
);
const AdminProjectStages = lazy(
  () => import("@/pages/admin/AdminProjectStages"),
);
const AdminErrors = lazy(() => import("@/pages/admin/AdminErrors"));
const SystemHealth = lazy(() => import("@/pages/admin/SystemHealth"));
const AdminSeo = lazy(() => import("@/pages/admin/AdminSeo"));
const AdminTemplates = lazy(() => import("@/pages/admin/AdminTemplates"));
const AdminIntegrations = lazy(() => import("@/pages/admin/AdminIntegrations"));
const Templates = lazy(() => import("@/pages/Templates"));
const TemplateDetail = lazy(() => import("@/pages/TemplateDetail"));
const BuildingTypes = lazy(() => import("@/pages/BuildingTypes"));
const BuildingTypeDetail = lazy(() => import("@/pages/BuildingTypeDetail"));
const DesignPlans = lazy(() => import("./pages/DesignPlans"));
const PlanStudio = lazy(() => import("./pages/PlanStudio"));
const FloorPlanOcr = lazy(() => import("./pages/FloorPlanOcr"));
const MarketTemplates = lazy(() => import("@/pages/MarketTemplates"));
const MyTemplates = lazy(() => import("@/pages/MyTemplates"));
const StudioLayout = lazy(() => import("@/components/studio/StudioLayout"));
const StudioOverview = lazy(() => import("@/pages/studio/StudioOverview"));
const StudioTool = lazy(() => import("@/pages/studio/StudioTool"));
const ErrorAnalysis = lazy(() => import("@/pages/studio/ErrorAnalysis"));

// Pro Connect pages, professional network
const Onboarding = lazy(() => import("@/pages/Onboarding"));
const CompleteRegistration = lazy(() => import("@/pages/CompleteRegistration"));
const ProConnectDirectory = lazy(
  () => import("@/pages/pro-connect/ProConnectDirectory"),
);
const ProConnectProfile = lazy(
  () => import("@/pages/pro-connect/ProConnectProfile"),
);
const ProConnectRegister = lazy(
  () => import("@/pages/pro-connect/ProConnectRegister"),
);
const ProConnectDashboard = lazy(
  () => import("@/pages/pro-connect/ProConnectDashboard"),
);
const Messages = lazy(() => import("@/pages/pro-connect/Messages"));
const ExploreMap = lazy(() => import("@/pages/map/ExploreMap"));

// Marketplace
const MarketplaceHome = lazy(
  () => import("@/pages/marketplace/MarketplaceHome"),
);
const MarketplaceCategoryPage = lazy(
  () => import("@/pages/marketplace/MarketplaceCategoryPage"),
);
const MarketplaceLocationPage = lazy(
  () => import("@/pages/marketplace/MarketplaceLocationPage"),
);
const MarketplaceCategoryLocationPage = lazy(
  () => import("@/pages/marketplace/MarketplaceCategoryLocationPage"),
);
const ProCategoryLocationPage = lazy(
  () => import("@/pages/pro-connect/ProCategoryLocationPage"),
);
const ListingDetail = lazy(() => import("@/pages/marketplace/ListingDetail"));
const PostListing = lazy(() => import("@/pages/marketplace/PostListing"));
const MyListings = lazy(() => import("@/pages/marketplace/MyListings"));
const OrderDetail = lazy(() => import("@/pages/marketplace/OrderDetail"));
const WorkerChannels = lazy(
  () => import("@/pages/worker-channels/WorkerChannels"),
);
const Achievements = lazy(() => import("@/pages/Achievements"));
const Rewards = lazy(() => import("@/pages/Rewards"));

// Admin Pro Connect
const AdminProConnect = lazy(() => import("@/pages/admin/AdminProConnect"));
const AdminImageEstimation = lazy(
  () => import("@/pages/admin/AdminImageEstimation"),
);
const AdminMarketplace = lazy(() => import("@/pages/admin/AdminMarketplace"));
const AdminFinance = lazy(() => import("@/pages/admin/AdminFinance"));
const AdminBlockchain = lazy(() => import("@/pages/admin/AdminBlockchain"));
const AdminBusinessLedger = lazy(
  () => import("@/pages/admin/AdminBusinessLedger"),
);
const AdminClientStatement = lazy(
  () => import("@/pages/admin/AdminClientStatement"),
);
const AdminExpenseLedger = lazy(
  () => import("@/pages/admin/AdminExpenseLedger"),
);
const AdminSupplierLedger = lazy(
  () => import("@/pages/admin/AdminSupplierLedger"),
);
const AdminSuppliers = lazy(() => import("@/pages/admin/AdminSuppliers"));
const AdManager = lazy(() => import("@/pages/admin/AdManager"));
const AdminSeoLocation = lazy(() => import("@/pages/admin/AdminSeoLocation"));
const AdminRewards = lazy(() => import("@/pages/admin/AdminRewards"));
const AdminCreditsAds = lazy(() => import("@/pages/admin/AdminCreditsAds"));
const CreditsPage = lazy(() => import("@/pages/Credits"));
const PostProduct = lazy(() => import("@/pages/marketplace/PostProduct"));
const EditShop = lazy(() => import("@/pages/marketplace/EditShop"));
const ProductDetail = lazy(() => import("@/pages/marketplace/ProductDetail"));
const MyProducts = lazy(() => import("@/pages/marketplace/MyProducts"));
const PromoteProduct = lazy(() => import("@/pages/marketplace/PromoteProduct"));
const MarketplaceLayout = lazy(
  () => import("@/components/marketplace/MarketplaceLayout"),
);
const SellerDashboard = lazy(
  () => import("@/pages/marketplace/SellerDashboard"),
);

// Project Intelligence routes
const PaintComparison = lazy(() => import("@/pages/PaintComparison"));
const Gallery = lazy(() => import("@/pages/Gallery"));
const CaseStudies = lazy(() => import("@/pages/CaseStudies"));
const BuildInNigeriaFromAbroad = lazy(
  () => import("@/pages/learn/BuildInNigeriaFromAbroad"),
);
const CaseStudyDetail = lazy(() => import("@/pages/CaseStudyDetail"));
const PropertiesDashboard = lazy(() => import("@/pages/PropertiesDashboard"));
const GalleryUpload = lazy(() => import("@/pages/GalleryUpload"));
const SurfaceAssessment = lazy(() => import("@/pages/SurfaceAssessment"));
const ProjectWorkspace = lazy(() => import("@/pages/ProjectWorkspace"));
const WorkspaceSettings = lazy(() => import("@/pages/WorkspaceSettings"));
const AcceptInvitation = lazy(() => import("@/pages/AcceptInvitation"));

const ProjectDetail = lazy(() => import("@/pages/ProjectDetail"));
const ClientEstimateView = lazy(() => import("@/pages/ClientEstimateView"));
const ClientEstimateEditor = lazy(() => import("@/pages/ClientEstimateEditor"));
const MaterialPriceTracker = lazy(() => import("@/pages/MaterialPriceTracker"));
const BoqGenerator = lazy(() => import("@/pages/BoqGenerator"));
const BoqStudio = lazy(() => import("@/pages/BoqStudio"));
const SupplierDirectory = lazy(
  () => import("@/pages/suppliers/SupplierDirectory"),
);
const SupplierProfilePage = lazy(
  () => import("@/pages/suppliers/SupplierProfilePage"),
);
const SupplierCompare = lazy(() => import("@/pages/suppliers/SupplierCompare"));
const SupplierRegister = lazy(
  () => import("@/pages/suppliers/SupplierRegister"),
);
const SupplierWorkspace = lazy(
  () => import("@/pages/suppliers/SupplierWorkspace"),
);
const ProcurementHome = lazy(
  () => import("@/pages/procurement/ProcurementHome"),
);
const ProjectIntelligence = lazy(
  () => import("@/pages/intelligence/IntelligenceDashboard"),
);
const PlatformAnalytics = lazy(() => import("@/pages/admin/AdminIntelligence"));
const ProcurementNew = lazy(() => import("@/pages/procurement/ProcurementNew"));
const ProcurementRequestDetail = lazy(
  () => import("@/pages/procurement/ProcurementRequestDetail"),
);
const GlobalMarkets = lazy(() => import("@/pages/GlobalMarkets"));
const MarketIntelligenceOverview = lazy(
  () => import("@/pages/market-intelligence/MarketOverview"),
);
const MarketIntelligenceStocks = lazy(
  () => import("@/pages/market-intelligence/StockMarket"),
);
const MarketIntelligenceStockDetail = lazy(
  () => import("@/pages/market-intelligence/StockDetail"),
);
const MarketIntelligenceMaterials = lazy(
  () => import("@/pages/market-intelligence/MaterialsMarket"),
);
const MarketIntelligenceTrends = lazy(
  () => import("@/pages/market-intelligence/IndustryTrends"),
);
const MarketIntelligenceInvestment = lazy(
  () => import("@/pages/market-intelligence/InvestmentInsights"),
);
const MarketIntelligenceNews = lazy(
  () => import("@/pages/market-intelligence/MarketNews"),
);
const MarketIntelligenceCompanies = lazy(
  () => import("@/pages/market-intelligence/Companies"),
);
const MarketIntelligenceCompanyProfile = lazy(
  () => import("@/pages/market-intelligence/CompanyProfile"),
);
const InvestorCentre = lazy(
  () => import("@/pages/market-intelligence/InvestorCentre"),
);
const AdminPricePipeline = lazy(
  () => import("@/pages/admin/AdminPricePipeline"),
);
const MaintenancePlanner = lazy(() => import("@/pages/MaintenancePlanner"));
const RegionalCostIndex = lazy(() => import("@/pages/RegionalCostIndex"));
const CarbonFootprint = lazy(() => import("@/pages/CarbonFootprint"));
const CashFlowTimeline = lazy(() => import("@/pages/CashFlowTimeline"));
const LabourEstimator = lazy(() => import("@/pages/LabourEstimator"));
const MarginCalculator = lazy(() => import("@/pages/MarginCalculator"));
const QuoteCheck = lazy(() => import("@/pages/QuoteCheck"));
const DefectDiagnosis = lazy(() => import("@/pages/DefectDiagnosis"));
const EstimateRefresh = lazy(() => import("@/pages/EstimateRefresh"));
const WarrantyCertificate = lazy(() => import("@/pages/WarrantyCertificate"));
const HeatComfort = lazy(() => import("@/pages/HeatComfort"));
const MaterialAdvisor = lazy(() => import("@/pages/MaterialAdvisor"));
const CodeReference = lazy(() => import("@/pages/CodeReference"));
const PlanningApprovals = lazy(() => import("@/pages/PlanningApprovals"));
const MaterialPriceIndex = lazy(() => import("@/pages/MaterialPriceIndex"));
const CircularReuse = lazy(() => import("@/pages/CircularReuse"));
const ContractorCredit = lazy(() => import("@/pages/ContractorCredit"));
const SolarPvEstimator = lazy(() => import("@/pages/SolarPvEstimator"));
const BimIfcImport = lazy(() => import("@/pages/BimIfcImport"));
const FourViewEnvelope = lazy(() => import("@/pages/FourViewEnvelope"));
const ConversationalEstimator = lazy(
  () => import("@/pages/ConversationalEstimator"),
);
const FieldSync = lazy(() => import("@/pages/FieldSync"));
const CountVision = lazy(() => import("@/pages/CountVision"));
const ElectricalEstimator = lazy(() => import("@/pages/ElectricalEstimator"));
const PlumbingEstimator = lazy(() => import("@/pages/PlumbingEstimator"));
const WaterproofingEstimator = lazy(
  () => import("@/pages/WaterproofingEstimator"),
);
const WallFinishEstimator = lazy(() => import("@/pages/WallFinishEstimator"));
const MineralStoneCalculator = lazy(
  () => import("@/pages/MineralStoneCalculator"),
);
const StuccoCalculator = lazy(() => import("@/pages/StuccoCalculator"));
const FlooringEstimator = lazy(() => import("@/pages/FlooringEstimator"));
const IncreteFlooringEstimator = lazy(
  () => import("@/pages/IncreteFlooringEstimator"),
);
const ReinforcementEstimator = lazy(
  () => import("@/pages/ReinforcementEstimator"),
);
const FoundationEstimator = lazy(() => import("@/pages/FoundationEstimator"));
const DoorsWindowsEstimator = lazy(
  () => import("@/pages/DoorsWindowsEstimator"),
);
const RenovationEstimator = lazy(() => import("@/pages/RenovationEstimator"));
const RetainingWallEstimator = lazy(
  () => import("@/pages/RetainingWallEstimator"),
);
const ParapetFasciaCalculator = lazy(
  () => import("@/pages/ParapetFasciaCalculator"),
);
const SlabPropFormworkCalculator = lazy(
  () => import("@/pages/SlabPropFormworkCalculator"),
);
const ExternalScaffoldingEstimator = lazy(
  () => import("@/pages/ExternalScaffoldingEstimator"),
);
const SoffitGutterEstimator = lazy(
  () => import("@/pages/SoffitGutterEstimator"),
);
const ConduitWiringEstimator = lazy(
  () => import("@/pages/ConduitWiringEstimator"),
);
const WaterTowerEstimator = lazy(() => import("@/pages/WaterTowerEstimator"));
const BoreholeWaterSystemEstimator = lazy(
  () => import("@/pages/BoreholeWaterSystemEstimator"),
);
const IcfWallEstimator = lazy(() => import("@/pages/IcfWallEstimator"));
const DefsCalculator = lazy(() => import("@/pages/DefsCalculator"));
const EifsWallEstimator = lazy(() => import("@/pages/EifsWallEstimator"));
const PlasterRenderCalculator = lazy(
  () => import("@/pages/PlasterRenderCalculator"),
);
const GlobalSiteSafetyEstimator = lazy(
  () => import("@/pages/GlobalSiteSafetyEstimator"),
);
const DiasporaBudgetTracker = lazy(
  () => import("@/pages/DiasporaBudgetTracker"),
);
const BuildExpenseTracker = lazy(() => import("@/pages/BuildExpenseTracker"));
const SteelBeamEstimator = lazy(() => import("@/pages/SteelBeamEstimator"));
const BeamAnalysis = lazy(() => import("@/pages/BeamAnalysis"));
const SectionProperties = lazy(() => import("@/pages/SectionProperties"));
const SteelWeight = lazy(() => import("@/pages/SteelWeight"));
const SteelFramingCalculator = lazy(
  () => import("@/pages/SteelFramingCalculator"),
);
const BoltTorque = lazy(() => import("@/pages/BoltTorque"));
const CladdingSheets = lazy(() => import("@/pages/CladdingSheets"));
const DeckingTakeoff = lazy(() => import("@/pages/DeckingTakeoff"));
const WaterTankSizing = lazy(() => import("@/pages/WaterTankSizing"));
const SteelUnitConverter = lazy(() => import("@/pages/SteelUnitConverter"));
const RateAnalysis = lazy(() => import("@/pages/RateAnalysis"));
const UsFramingTakeoff = lazy(() => import("@/pages/UsFramingTakeoff"));
const StormwaterSoakaway = lazy(() => import("@/pages/StormwaterSoakaway"));
const SoilBearingPileCapacity = lazy(
  () => import("@/pages/SoilBearingPileCapacity"),
);
const LiftTrafficCalculator = lazy(
  () => import("@/pages/LiftTrafficCalculator"),
);
const SwimmingPoolCalculator = lazy(
  () => import("@/pages/SwimmingPoolCalculator"),
);
const AirConditioningLoad = lazy(() => import("@/pages/AirConditioningLoad"));
const SuspendedSlabStairCalculator = lazy(
  () => import("@/pages/SuspendedSlabStairCalculator"),
);
const StairCalculator = lazy(() => import("@/pages/StairCalculator"));
const RoofCoveringCalculator = lazy(
  () => import("@/pages/RoofCoveringCalculator"),
);
const RoofGeometryEditor3D = lazy(() => import("@/pages/RoofGeometryEditor3D"));
const TypologyAssemblyComparison = lazy(
  () => import("@/pages/TypologyAssemblyComparison"),
);
const Excavation = lazy(() => import("@/pages/Excavation"));
const SiteClearance = lazy(() => import("@/pages/SiteClearance"));
const Scaffolding = lazy(() => import("@/pages/Scaffolding"));
const Mobilisation = lazy(() => import("@/pages/Mobilisation"));
const Preliminaries = lazy(() => import("@/pages/Preliminaries"));
const Faq = lazy(() => import("@/pages/Faq"));
const FaqArticle = lazy(() => import("@/pages/FaqArticle"));
const GeneratorEstimator = lazy(() => import("@/pages/GeneratorEstimator"));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    scrollToPageTop({ behavior: "auto" });
  }, [pathname]);
  return null;
}

/** Suspense fallback: FRELUX-configurable branded loader
 *  (Admin Settings -> Loading Experience). Falls back to a plain spinner
 *  when the loader is disabled in settings. */
function PageLoader() {
  return <BrandedLoader />;
}

// Handle notification clicks and subscription rotations from the service worker
function NotificationClickHandler() {
  const navigate = useNavigate();
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (
        event.data?.type === "NOTIFICATION_CLICK" &&
        typeof event.data?.url === "string"
      ) {
        const raw = event.data.url.trim();
        let target: string | null = null;
        if (raw.startsWith("/") && !raw.startsWith("//")) {
          target = raw;
        } else {
          try {
            const parsed = new URL(raw, window.location.origin);
            if (parsed.origin === window.location.origin) {
              target =
                `${parsed.pathname}${parsed.search}${parsed.hash}` || "/";
            }
          } catch {
            target = null;
          }
        }
        if (target) navigate(target);
      } else if (event.data?.type === "PUSH_SUBSCRIPTION_CHANGED") {
        void import("@/lib/push-notifications").then(
          ({ syncSubscriptionChange }) =>
            syncSubscriptionChange({
              oldEndpoint: event.data?.oldEndpoint ?? null,
              subscription: event.data?.subscription ?? null,
            }),
        );
      }
    };
    navigator.serviceWorker?.addEventListener("message", handler);
    return () =>
      navigator.serviceWorker?.removeEventListener("message", handler);
  }, [navigate]);
  useEffect(() => {
    // Devices subscribed with an outdated Web Push key never receive alerts;
    // quietly move them onto the key the server signs with. No prompt: this
    // only acts when permission is already granted and a subscription exists.
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    )
      return;
    void import("@/lib/push-notifications")
      .then(({ ensurePushKeyCurrent }) => ensurePushKeyCurrent())
      .catch(() => {});
  }, []);
  return null;
}

// Redirect old calculator routes to consolidated hubs with mode preserved
function RedirectToHub({ to, mode }: { to: string; mode?: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    const search = mode ? `?mode=${mode}` : "";
    navigate(`${to}${search}`, { replace: true });
  }, [navigate, to, mode]);
  return null;
}

function ProjectIdRedirect() {
  const { id } = useParams<{ id: string }>();
  return (
    <Navigate to={id ? `/contractor/projects/${id}` : "/my-projects"} replace />
  );
}

export default function App() {
  // FRELUX Entry Experience visibility: it gets exactly one chance, ever -
  // a brand-new visitor whose very first page load is the homepage.
  // Deep links (calculators, articles, tools), reloads and any in-session
  // navigation always land on real content. The flag is consumed at boot
  // either way, so the overlay can never replay later in the session.
  const [entryDismissed, setEntryDismissed] = useState(() => {
    const firstHomepageLoad =
      typeof window !== "undefined" &&
      window.location.pathname === "/" &&
      !hasEnteredBefore();
    markEntered(); // idempotent: consumed now either way
    return !firstHomepageLoad;
  });
  useTypography();
  useWebVitals();

  // Lazy-load non-critical CSS (animations & visual effects) after first paint
  // to reduce the initial CSS payload and improve LCP on slower networks.
  useEffect(() => {
    import("@/styles/animations.css");
  }, []);
  return (
    <ErrorBoundary boundaryName="app-root">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[9999] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:text-sm"
      >
        Skip to main content
      </a>
      <AuthProvider>
        <MarketProvider>
          <GlobalSettingsProvider>
            <ToastProvider>
              <NotificationsProvider>
                <CreditsProvider>
                  <WorkspaceProvider>
                    <Suspense fallback={null}>
                      <AnalyticsScripts />
                    </Suspense>
                    <Suspense fallback={null}>
                      <AdBlockNotice />
                    </Suspense>
                    {!entryDismissed && (
                      <EntryExperience
                        onComplete={() => setEntryDismissed(true)}
                      />
                    )}
                    <BrowserRouter>
                      <ScrollToTop />
                      {/* An account a provider created without a phone number
                      and a country can only reach the completion page. */}
                      <RegistrationGate />
                      {/* Signed-in users accept the current Terms once per version. */}
                      <TermsAcceptanceGate />
                      <Suspense fallback={null}>
                        <TrafficTracker />
                      </Suspense>
                      <NotificationClickHandler />
                      <Suspense fallback={null}>
                        <MessageNotifier />
                      </Suspense>
                      <Suspense fallback={null}>
                        <ServerNotificationSync />
                      </Suspense>
                      <Suspense fallback={null}>
                        <PrintReturnHandler />
                      </Suspense>
                      <Suspense fallback={null}>
                        <FeedbackBanner />
                      </Suspense>
                      {/* Held back while the first-visit Entry Experience is on
                    screen, so newcomers are welcomed by the brand before
                    the consent prompt (it appears right after they enter). */}
                      {!entryDismissed ? null : (
                        <Suspense fallback={null}>
                          <CookieBanner />
                        </Suspense>
                      )}
                      <LocaleAwareRoutes>
                        {/* ─────────────────────────────────────────────────────── */}
                        {/* PUBLIC SITE, all public-facing pages under Layout */}
                        {/* No admin links, routes, or components appear here. */}
                        {/* ─────────────────────────────────────────────────────── */}

                        <Route element={<Layout />}>
                          {/* Home workspace */}
                          <Route
                            path="/"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Home />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/start-building"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <StartBuilding />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/construction-tools"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ConstructionTools />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/market/:code"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <MarketLanding />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/market/:code/templates"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <MarketTemplates />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/market/:code/templates/:slug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <TemplateDetail />
                              </Suspense>
                            }
                          />
                          {/* 5 Core Pillars Structure (Section 1.B.1 / 2.D.2) */}

                          {/* Pillar 1: Tools & Estimators (/tools/) */}
                          <Route
                            path="/tools"
                            element={
                              <Navigate to="/construction-tools" replace />
                            }
                          />
                          <Route
                            path="/tools/:category"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ConstructionTools />
                              </Suspense>
                            }
                          />
                          {/* Pillar 1 categorized tool subroutes */}
                          <Route
                            path="/tools/finishes/paint"
                            element={
                              <Navigate to="/paint-calculator" replace />
                            }
                          />
                          <Route
                            path="/tools/finishes/tiles"
                            element={<Navigate to="/tile-calculator" replace />}
                          />
                          <Route
                            path="/tools/finishes/screeding"
                            element={
                              <Navigate to="/screeding-calculator" replace />
                            }
                          />
                          <Route
                            path="/tools/finishes/pop"
                            element={
                              <Navigate to="/pop-ceiling-calculator" replace />
                            }
                          />
                          <Route
                            path="/tools/finishes/flooring"
                            element={<Navigate to="/flooring" replace />}
                          />
                          <Route
                            path="/tools/finishes/waterproofing"
                            element={<Navigate to="/waterproofing" replace />}
                          />
                          <Route
                            path="/tools/structure/build-to-roof"
                            element={
                              <Navigate to="/build-to-roof-estimator" replace />
                            }
                          />
                          <Route
                            path="/tools/structure/concrete"
                            element={
                              <Navigate to="/structural-calculator" replace />
                            }
                          />
                          <Route
                            path="/tools/structure/foundation"
                            element={
                              <Navigate to="/foundation-calculator" replace />
                            }
                          />
                          <Route
                            path="/tools/structure/rebar"
                            element={<Navigate to="/reinforcement" replace />}
                          />
                          <Route
                            path="/tools/services/electrical"
                            element={<Navigate to="/electrical" replace />}
                          />
                          <Route
                            path="/tools/services/plumbing"
                            element={<Navigate to="/plumbing" replace />}
                          />
                          <Route
                            path="/tools/services/solar"
                            element={
                              <Navigate to="/solar-pv-estimator" replace />
                            }
                          />
                          <Route
                            path="/tools/services/comfort"
                            element={<Navigate to="/heat-comfort" replace />}
                          />
                          <Route
                            path="/tools/components/doors-windows"
                            element={<Navigate to="/doors-windows" replace />}
                          />
                          <Route
                            path="/tools/project/boq"
                            element={<Navigate to="/boq-generator" replace />}
                          />
                          <Route
                            path="/tools/project/labour"
                            element={
                              <Navigate to="/labour-estimator" replace />
                            }
                          />
                          <Route
                            path="/tools/project/margin"
                            element={
                              <Navigate to="/margin-calculator" replace />
                            }
                          />
                          <Route
                            path="/tools/project/timeline"
                            element={
                              <Navigate to="/project-timeline" replace />
                            }
                          />
                          <Route
                            path="/tools/project/cash-flow"
                            element={
                              <Navigate to="/cash-flow-timeline" replace />
                            }
                          />
                          <Route
                            path="/tools/ai/photo-estimator"
                            element={
                              <Navigate to="/smart-calculator" replace />
                            }
                          />
                          <Route
                            path="/tools/ai/color-assistant"
                            element={
                              <Navigate to="/ai-color-assistant" replace />
                            }
                          />
                          <Route
                            path="/tools/ai/defects"
                            element={
                              <Navigate to="/defect-diagnosis" replace />
                            }
                          />

                          {/* Pillar 2: Prices & Market Intelligence (/prices/) */}
                          <Route
                            path="/prices/trends"
                            element={<Navigate to="/prices" replace />}
                          />
                          <Route
                            path="/prices/regional-indices"
                            element={
                              <Navigate to="/regional-cost-index" replace />
                            }
                          />

                          {/* Pillar 3: Project Workspace (/projects/) */}
                          <Route
                            path="/projects"
                            element={<Navigate to="/my-projects" replace />}
                          />
                          <Route
                            path="/projects/templates"
                            element={<Navigate to="/templates" replace />}
                          />
                          <Route
                            path="/projects/:id"
                            element={<ProjectIdRedirect />}
                          />

                          {/* Pillar 4: Network & Commerce (/network/) */}
                          <Route
                            path="/network"
                            element={<Navigate to="/pro-connect" replace />}
                          />
                          <Route
                            path="/network/pros"
                            element={<Navigate to="/pro-connect" replace />}
                          />
                          <Route
                            path="/network/marketplace"
                            element={<Navigate to="/marketplace" replace />}
                          />

                          {/* Pillar 5: Knowledge & Enterprise (/learn/) */}
                          <Route
                            path="/learn/glossary"
                            element={<Navigate to="/learn" replace />}
                          />

                          {/* Legacy path: every internal link, WhatsApp share and
                        search result pointing at /calculators keeps working. */}
                          <Route
                            path="/calculators"
                            element={
                              <Navigate to="/construction-tools" replace />
                            }
                          />

                          {/* Consolidated calculator hubs */}
                          <Route
                            path="/paint-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <PaintingCalculatorHub />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/screeding-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ScreedingCalculatorHub />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/pop-ceiling-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <PopCeilingCalculatorHub />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/wallpaper-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <WallpaperCalculator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/tile-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <TileCalculatorHub />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/finish-estimator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <FinishingCalculatorHub />
                              </Suspense>
                            }
                          />

                          {/* 301 redirects from old secondary routes to consolidated hubs */}
                          <Route
                            path="/cost-estimator"
                            element={
                              <RedirectToHub
                                to="/paint-calculator/"
                                mode="cost"
                              />
                            }
                          />
                          <Route
                            path="/painting-estimator"
                            element={
                              <RedirectToHub
                                to="/paint-calculator/"
                                mode="room-estimate"
                              />
                            }
                          />
                          <Route
                            path="/screeding-cost-estimator"
                            element={
                              <RedirectToHub
                                to="/screeding-calculator/"
                                mode="cost"
                              />
                            }
                          />
                          <Route
                            path="/pop-ceiling-cost-estimator"
                            element={
                              <RedirectToHub
                                to="/pop-ceiling-calculator/"
                                mode="cost"
                              />
                            }
                          />
                          <Route
                            path="/tile-cost-estimator"
                            element={
                              <RedirectToHub
                                to="/tile-calculator/"
                                mode="cost"
                              />
                            }
                          />
                          <Route
                            path="/tyrolene-estimator"
                            element={
                              <RedirectToHub
                                to="/finish-estimator/"
                                mode="tyrolene"
                              />
                            }
                          />
                          <Route
                            path="/image-estimator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ImageEstimator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/visual-finishing-estimator"
                            element={
                              <Navigate
                                to="/tools/visual-finishing-estimator"
                                replace
                              />
                            }
                          />
                          <Route
                            path="/tools/visual-finishing-estimator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <VisualFinishingEstimator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/smart-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <SmartCalculator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/structural-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <StructuralCalculator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/german-floor-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <GermanFloorCalculator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/fence-block-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <FenceBlockCalculator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/window-blind-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <WindowBlindsEstimator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/concrete-takeoff-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ConcreteTakeoffPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/earthworks-cut-fill"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <EarthworksEstimator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/roof-framing-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <RoofFramingEstimator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/foundation-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <FoundationCalculator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/project-timeline"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProjectTimeline />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/construction-sequence"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ConstructionSequence />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/build-to-roof-estimator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <BuildToRoofEstimator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/mathematical-plan-elevation"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <MathematicalPlanElevation />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/tv-console-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <TvConsoleCalculator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/tall-building-structure"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <TallBuildingCalculator />
                              </Suspense>
                            }
                          />

                          {/* Colors workspace */}
                          <Route
                            path="/colors"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Colors />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/colors/compare"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <CompareColors />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/colors/paint/:slug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <PaintColorDetail />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/colors/:slug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ColorDetail />
                              </Suspense>
                            }
                          />

                          <Route
                            path="/ai-color-assistant"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AiColorAssistant />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/color-preview"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ColorPreview />
                              </Suspense>
                            }
                          />

                          {/* Projects workspace */}
                          <Route
                            path="/my-projects"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <MyProjects />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/templates"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Templates />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/building-types"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <BuildingTypes />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/design-plans"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <DesignPlans />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/plan-studio"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <PlanStudio />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/floor-plan-ocr"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <FloorPlanOcr />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/building-types/:slug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <BuildingTypeDetail />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/templates/:slug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <TemplateDetail />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/my-templates"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <MyTemplates />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/shared/:id"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <SharedProject />
                              </Suspense>
                            }
                          />

                          <Route
                            path="/quote/:token"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <QuoteShare />
                              </Suspense>
                            }
                          />

                          {/* Dashboard */}
                          <Route
                            path="/dashboard"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Dashboard />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/onboarding"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Onboarding />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/complete-registration"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <CompleteRegistration />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/profile"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Profile />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/pricing"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Pricing />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/confirm-summary"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ConfirmSummary />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/verify"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Verify />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/metrics"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Metrics />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/brand-studio"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <BrandStudio />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/document-studio"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <DocumentStudio />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/achievements"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Achievements />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/rewards"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Rewards />
                              </Suspense>
                            }
                          />

                          {/* Contractor Experience */}
                          <Route
                            path="/contractor"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ContractorProjects />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/contractor/wizard"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProjectWizard />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/contractor/projects/:id"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProjectDashboard />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/contractor/predictive"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <PredictiveAnalytics />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/contractor/iot"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <IotTelemetry />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/contractor/logistics"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <LogisticsBoard />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/contractor/compliance"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ComplianceStandards />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/clients"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ClientManagement />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/quotes"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <QuotePipeline />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/analytics"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <EstimateAnalytics />
                              </Suspense>
                            }
                          />

                          <Route
                            path="/printables"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Printables />
                              </Suspense>
                            }
                          />

                          <Route
                            path="/settings/preferences"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProjectSettings />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/unit-converter"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <UnitConverter />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/glossary"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Glossary />
                              </Suspense>
                            }
                          />

                          <Route
                            path="/prices"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <MaterialPrices />
                              </Suspense>
                            }
                          />

                          {/* Learn workspace */}
                          <Route
                            path="/learn"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Learn />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/user-guide"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <UserGuide />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/learn/category/:categorySlug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <LearnCategory />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/learn/wall-finishing/:marketCode/:articleSlug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <WallFinishingArticle />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/learn/wall-finishing/:marketCode"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <WallFinishingLibrary />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/learn/library"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <LearnLibrary />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/learn/:articleSlug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <LearnArticle />
                              </Suspense>
                            }
                          />

                          {/* Account / About / Contact */}
                          <Route
                            path="/feedback"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Feedback />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/contact"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Contact />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/partners"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Partners />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/engineering-standards"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <EngineeringStandards />
                              </Suspense>
                            }
                          />

                          <Route
                            path="/editorial"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Editorial />
                              </Suspense>
                            }
                          />

                          <Route
                            path="/about"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <About />
                              </Suspense>
                            }
                          />

                          {/* Legal pages */}
                          <Route
                            path="/privacy-policy"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <PrivacyPolicy />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/data-request"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <DataRequest />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/terms"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Terms />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/cookie-policy"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <CookiePolicy />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/disclaimer"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Disclaimer />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/ai-disclaimer"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AiDisclaimer />
                              </Suspense>
                            }
                          />
                          {/* Phase 7, FRELUX AI API docs + key manager */}
                          <Route
                            path="/escrow"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <DiasporaEscrow />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/pro-connect/escrow"
                            element={<Navigate to="/escrow" replace />}
                          />
                          <Route
                            path="/developers/merchant-webhooks"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <MerchantMarketplaceApi />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/marketplace/merchant-api"
                            element={
                              <Navigate
                                to="/developers/merchant-webhooks"
                                replace
                              />
                            }
                          />
                          <Route
                            path="/compliance/data-residency"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <DataResidencyCenter />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/tools/offline-sync"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <OfflineSyncHub />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/pro-connect/liquidity"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <MarketplaceSeedingHub />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/developers"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <DeveloperPortal />
                              </Suspense>
                            }
                          />

                          {/* Global 3D map: professionals, open projects, materials */}
                          <Route
                            path="/map"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ExploreMap />
                              </Suspense>
                            }
                          />

                          {/* Pro Connect, Professional Network */}
                          <Route
                            path="/pro-connect"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProConnectDirectory />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/pro-connect/register"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProConnectRegister />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/pro-connect/dashboard"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProConnectDashboard />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/pro-connect/:slug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProConnectProfile />
                              </Suspense>
                            }
                          />

                          {/* Marketplace, wrapped in dedicated MarketplaceLayout */}
                          <Route
                            path="/marketplace"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <MarketplaceLayout />
                              </Suspense>
                            }
                          >
                            <Route index element={<MarketplaceHome />} />
                            <Route path="post" element={<PostListing />} />
                            <Route
                              path="my-listings"
                              element={<MyListings />}
                            />
                            <Route
                              path="category/:categorySlug"
                              element={<MarketplaceCategoryPage />}
                            />
                            <Route
                              path="sellers/:locationSlug"
                              element={<MarketplaceLocationPage />}
                            />
                            <Route
                              path=":categorySlug/:locationSlug"
                              element={<MarketplaceCategoryLocationPage />}
                            />
                            <Route
                              path="products/post"
                              element={<PostProduct />}
                            />
                            <Route
                              path="shops/:id/edit"
                              element={<EditShop />}
                            />
                            <Route
                              path="products/my"
                              element={<MyProducts />}
                            />
                            {/* The seller form and My Listings linked this older
                              path, which had no route and 404'd. */}
                            <Route
                              path="my-products"
                              element={<MyProductsLegacyRedirect />}
                            />
                            <Route
                              path="supplier-portal"
                              element={<SupplierPortal />}
                            />
                            <Route
                              path="seller-dashboard"
                              element={<SellerDashboard />}
                            />
                            <Route
                              path="products/:id"
                              element={<ProductDetail />}
                            />
                            <Route
                              path="products/:id/promote"
                              element={<PromoteProduct />}
                            />
                            <Route
                              path="products"
                              element={<MarketplaceHome />}
                            />
                            <Route
                              path="orders/:id"
                              element={<OrderDetail />}
                            />
                            <Route path=":id" element={<ListingDetail />} />
                          </Route>
                          <Route
                            path="/pro/:categorySlug/:locationSlug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProCategoryLocationPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/messages"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Messages />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/messages/:conversationId"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <Messages />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/worker-channels"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <WorkerChannels />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/worker-channels/:channelSlug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <WorkerChannels />
                              </Suspense>
                            }
                          />
                          {/* Public tool/engine pages: moved under the public Layout (2026-10-04)
                    so they get the Navbar, Footer and site chrome like every other page. */}
                          <Route
                            path="/paint-comparison"
                            element={<PaintComparison />}
                          />
                          <Route
                            path="/surface-assessment"
                            element={<SurfaceAssessment />}
                          />
                          <Route
                            path="/material-prices"
                            element={<MaterialPriceTracker />}
                          />
                          <Route
                            path="/price-book"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <PriceBook />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/maintenance-planner"
                            element={<MaintenancePlanner />}
                          />
                          <Route
                            path="/boq-generator"
                            element={<BoqGenerator />}
                          />
                          <Route
                            path="/boq-studio"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <BoqStudio />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/suppliers"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <SupplierDirectory />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/suppliers/compare"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <SupplierCompare />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/suppliers/register"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <SupplierRegister />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/suppliers/workspace"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <SupplierWorkspace />
                              </Suspense>
                            }
                          />
                          {/* Last, so the static supplier routes above win. */}
                          <Route
                            path="/suppliers/:slug"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <SupplierProfilePage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/procurement"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProcurementHome />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/procurement/new"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProcurementNew />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/intelligence"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProjectIntelligence />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/procurement/:id"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ProcurementRequestDetail />
                              </Suspense>
                            }
                          />
                          {/* The roadmap carried internal release notes
                            (unshipped work, ad unit ids, verification gaps)
                            that are not for public eyes. The URL still
                            resolves so old links and search results land
                            somewhere useful. */}
                          <Route
                            path="/roadmap"
                            element={<Navigate to="/user-guide" replace />}
                          />
                          <Route
                            path="/global-markets"
                            element={<GlobalMarkets />}
                          />
                          <Route
                            path="/market-intelligence"
                            element={<MarketIntelligenceOverview />}
                          />
                          <Route
                            path="/market-intelligence/stocks"
                            element={<MarketIntelligenceStocks />}
                          />
                          <Route
                            path="/market-intelligence/stocks/:symbol"
                            element={<MarketIntelligenceStockDetail />}
                          />
                          <Route
                            path="/market-intelligence/materials"
                            element={<MarketIntelligenceMaterials />}
                          />
                          <Route
                            path="/market-intelligence/trends"
                            element={<MarketIntelligenceTrends />}
                          />
                          <Route
                            path="/market-intelligence/investment"
                            element={<MarketIntelligenceInvestment />}
                          />
                          <Route
                            path="/market-intelligence/news"
                            element={<MarketIntelligenceNews />}
                          />
                          <Route
                            path="/market-intelligence/companies"
                            element={<MarketIntelligenceCompanies />}
                          />
                          <Route
                            path="/market-intelligence/companies/:symbol"
                            element={<MarketIntelligenceCompanyProfile />}
                          />
                          <Route
                            path="/investor-centre"
                            element={<InvestorCentre />}
                          />
                          <Route
                            path="/regional-cost-index"
                            element={<RegionalCostIndex />}
                          />
                          <Route
                            path="/carbon-footprint"
                            element={<CarbonFootprint />}
                          />
                          <Route
                            path="/cash-flow-timeline"
                            element={<CashFlowTimeline />}
                          />
                          <Route
                            path="/labour-estimator"
                            element={<LabourEstimator />}
                          />
                          <Route
                            path="/margin-calculator"
                            element={<MarginCalculator />}
                          />
                          <Route path="/quote-check" element={<QuoteCheck />} />
                          <Route
                            path="/defect-diagnosis"
                            element={<DefectDiagnosis />}
                          />
                          <Route
                            path="/estimate-refresh"
                            element={<EstimateRefresh />}
                          />
                          <Route
                            path="/warranty-certificate"
                            element={<WarrantyCertificate />}
                          />
                          <Route
                            path="/heat-comfort"
                            element={<HeatComfort />}
                          />
                          <Route
                            path="/material-advisor"
                            element={<MaterialAdvisor />}
                          />
                          <Route
                            path="/site-intelligence"
                            element={<SiteIntelligence />}
                          />
                          <Route
                            path="/price-index"
                            element={
                              <Navigate to="/material-price-index" replace />
                            }
                          />
                          <Route
                            path="/site-tracker"
                            element={
                              <Navigate to="/diaspora-tracker" replace />
                            }
                          />
                          <Route
                            path="/site-tracker/:projectId"
                            element={<LegacySiteTrackerRedirect />}
                          />
                          <Route
                            path="/diaspora-tracker"
                            element={<DiasporaTracker />}
                          />
                          <Route
                            path="/diaspora-tracker/invite"
                            element={<DiasporaInvite />}
                          />
                          <Route
                            path="/diaspora-tracker/:projectId"
                            element={<DiasporaProject />}
                          />
                          <Route
                            path="/code-reference"
                            element={<CodeReference />}
                          />
                        </Route>
                        <Route element={<Layout />}>
                          <Route
                            path="/planning-approvals"
                            element={<PlanningApprovals />}
                          />
                          <Route
                            path="/material-price-index"
                            element={<MaterialPriceIndex />}
                          />
                          <Route
                            path="/material-price-index/page/:page"
                            element={<MaterialPriceIndex />}
                          />
                          <Route
                            path="/circular-reuse"
                            element={<CircularReuse />}
                          />
                          <Route
                            path="/contractor-credit"
                            element={<ContractorCredit />}
                          />
                          <Route
                            path="/solar-pv-estimator"
                            element={<SolarPvEstimator />}
                          />
                          <Route
                            path="/bim-ifc-import"
                            element={
                              <RequireSession>
                                <BimIfcImport />
                              </RequireSession>
                            }
                          />
                          <Route
                            path="/timber-frame"
                            element={<TimberFrameEstimator />}
                          />
                          <Route
                            path="/joinery-metalwork"
                            element={<JoineryMetalworkEstimator />}
                          />
                          <Route
                            path="/four-view-envelope"
                            element={<FourViewEnvelope />}
                          />
                          <Route
                            path="/conversational-estimator"
                            element={<ConversationalEstimator />}
                          />
                          <Route path="/field-sync" element={<FieldSync />} />
                          <Route
                            path="/count-vision"
                            element={<CountVision />}
                          />
                          <Route
                            path="/electrical"
                            element={<ElectricalEstimator />}
                          />
                          <Route
                            path="/plumbing"
                            element={<PlumbingEstimator />}
                          />
                          <Route
                            path="/waterproofing"
                            element={<WaterproofingEstimator />}
                          />
                          <Route
                            path="/wall-finish-estimator"
                            element={<WallFinishEstimator />}
                          />
                          {/* The finish engines were only reachable as tabs on the
                            finish hub, so the URLs their breadcrumbs advertise
                            did not exist. These two give each finish its own
                            address. */}
                          <Route
                            path="/mineral-stone-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <MineralStoneCalculator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/stucco-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <StuccoCalculator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/masonry-calculator"
                            element={
                              <StandaloneTakeoffPage initialEngine="masonry" />
                            }
                          />
                          <Route
                            path="/plastering-calculator"
                            element={
                              <StandaloneTakeoffPage initialEngine="plastering" />
                            }
                          />
                          <Route
                            path="/drywall-calculator"
                            element={
                              <StandaloneTakeoffPage initialEngine="drywall" />
                            }
                          />
                          <Route
                            path="/paving-calculator"
                            element={
                              <StandaloneTakeoffPage initialEngine="paving" />
                            }
                          />
                          <Route
                            path="/drainage-calculator"
                            element={
                              <StandaloneTakeoffPage initialEngine="drainage" />
                            }
                          />
                          <Route
                            path="/septic-sizing-calculator"
                            element={
                              <StandaloneTakeoffPage initialEngine="septic" />
                            }
                          />
                          <Route
                            path="/temporary-works-calculator"
                            element={
                              <StandaloneTakeoffPage initialEngine="temporary-works" />
                            }
                          />
                          <Route
                            path="/insulation-calculator"
                            element={
                              <StandaloneTakeoffPage initialEngine="insulation" />
                            }
                          />
                          <Route
                            path="/demolition-calculator"
                            element={
                              <StandaloneTakeoffPage initialEngine="demolition" />
                            }
                          />
                          <Route
                            path="/blueprint-takeoff"
                            element={
                              <RequireSession>
                                <BlueprintTakeoff />
                              </RequireSession>
                            }
                          />
                          <Route
                            path="/flooring"
                            element={<FlooringEstimator />}
                          />
                          <Route
                            path="/increte-flooring-calculator"
                            element={<IncreteFlooringEstimator />}
                          />
                          <Route
                            path="/reinforcement"
                            element={<ReinforcementEstimator />}
                          />
                          <Route
                            path="/foundation"
                            element={<FoundationEstimator />}
                          />
                          <Route
                            path="/doors-windows"
                            element={<DoorsWindowsEstimator />}
                          />
                          <Route path="/faq" element={<Faq />} />
                          <Route path="/faq/:slug" element={<FaqArticle />} />
                          <Route
                            path="/renovation-estimator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <RenovationEstimator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/parapet-fascia-calculator"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <ParapetFasciaCalculator />
                              </Suspense>
                            }
                          />
                          <Route
                            path="/retaining-wall-calculator"
                            element={<RetainingWallEstimator />}
                          />
                          <Route
                            path="/slab-prop-formwork-calculator"
                            element={<SlabPropFormworkCalculator />}
                          />
                          <Route
                            path="/external-scaffolding-calculator"
                            element={<ExternalScaffoldingEstimator />}
                          />
                          <Route
                            path="/rainwater-gutter-soffit-cost-estimator"
                            element={<SoffitGutterEstimator />}
                          />
                          <Route
                            path="/electrical-conduit-wiring-estimator"
                            element={<ConduitWiringEstimator />}
                          />
                          <Route
                            path="/water-tower-staging-estimator"
                            element={<WaterTowerEstimator />}
                          />
                          <Route
                            path="/borehole-water-system-estimator"
                            element={<BoreholeWaterSystemEstimator />}
                          />
                          <Route
                            path="/icf-wall-estimator"
                            element={<IcfWallEstimator />}
                          />
                          <Route
                            path="/icf-calculator"
                            element={
                              <Navigate to="/icf-wall-estimator" replace />
                            }
                          />
                          <Route
                            path="/eifs-wall-estimator"
                            element={<EifsWallEstimator />}
                          />
                          <Route
                            path="/plaster-render-calculator"
                            element={<PlasterRenderCalculator />}
                          />
                          <Route
                            path="/eifs-calculator"
                            element={
                              <Navigate to="/eifs-wall-estimator" replace />
                            }
                          />
                          <Route
                            path="/defs-calculator"
                            element={<DefsCalculator />}
                          />
                          <Route
                            path="/etics-calculator"
                            element={
                              <Navigate to="/eifs-wall-estimator" replace />
                            }
                          />
                          <Route
                            path="/borehole-estimator"
                            element={
                              <Navigate
                                to="/borehole-water-system-estimator"
                                replace
                              />
                            }
                          />
                          <Route
                            path="/global-site-safety-estimator"
                            element={<GlobalSiteSafetyEstimator />}
                          />
                          <Route
                            path="/diaspora-budget-tracker"
                            element={<DiasporaBudgetTracker />}
                          />
                          <Route
                            path="/build-expense-tracker"
                            element={<BuildExpenseTracker />}
                          />
                          <Route
                            path="/diaspora-expense-tracker"
                            element={
                              <Navigate to="/build-expense-tracker" replace />
                            }
                          />
                          <Route
                            path="/structural-steel-i-beam-calculator"
                            element={<SteelBeamEstimator />}
                          />
                          <Route
                            path="/beam-analysis"
                            element={<BeamAnalysis />}
                          />
                          <Route
                            path="/section-properties"
                            element={<SectionProperties />}
                          />
                          <Route
                            path="/steel-weight"
                            element={<SteelWeight />}
                          />
                          <Route
                            path="/steel-framing-calculator"
                            element={<SteelFramingCalculator />}
                          />
                          <Route path="/bolt-torque" element={<BoltTorque />} />
                          <Route
                            path="/cladding"
                            element={<CladdingSheets />}
                          />
                          <Route path="/decking" element={<DeckingTakeoff />} />
                          <Route
                            path="/water-tank"
                            element={<WaterTankSizing />}
                          />
                          <Route
                            path="/steel-unit-converter"
                            element={<SteelUnitConverter />}
                          />
                          <Route
                            path="/rate-analysis"
                            element={<RateAnalysis />}
                          />
                          <Route
                            path="/us-framing-drywall"
                            element={<UsFramingTakeoff />}
                          />
                          <Route
                            path="/stormwater-soakaway"
                            element={<StormwaterSoakaway />}
                          />
                          <Route
                            path="/soil-bearing-pile-capacity"
                            element={<SoilBearingPileCapacity />}
                          />
                          <Route
                            path="/lift-traffic-calculator"
                            element={<LiftTrafficCalculator />}
                          />
                          <Route
                            path="/swimming-pool-calculator"
                            element={<SwimmingPoolCalculator />}
                          />
                          <Route
                            path="/air-conditioning-load-calculator"
                            element={<AirConditioningLoad />}
                          />
                          <Route
                            path="/suspended-slab-stair-takeoff"
                            element={<SuspendedSlabStairCalculator />}
                          />
                          <Route
                            path="/stair-calculator"
                            element={<StairCalculator />}
                          />
                          <Route
                            path="/roof-covering-calculator"
                            element={<RoofCoveringCalculator />}
                          />
                          <Route
                            path="/roof-geometry-editor"
                            element={<RoofGeometryEditor3D />}
                          />
                          <Route
                            path="/building-typology-comparison"
                            element={<TypologyAssemblyComparison />}
                          />
                          <Route path="/excavation" element={<Excavation />} />
                          <Route
                            path="/site-clearance"
                            element={<SiteClearance />}
                          />
                          <Route
                            path="/scaffolding"
                            element={<Scaffolding />}
                          />
                          <Route
                            path="/mobilisation"
                            element={<Mobilisation />}
                          />
                          <Route
                            path="/preliminaries"
                            element={<Preliminaries />}
                          />
                          <Route
                            path="/generator"
                            element={<GeneratorEstimator />}
                          />
                          <Route
                            path="*"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <NotFound />
                              </Suspense>
                            }
                          />
                        </Route>

                        {/* ─────────────────────────────────────────────────────── */}
                        {/* AUTH PAGES, standalone, no public Layout or admin chrome */}
                        {/* ─────────────────────────────────────────────────────── */}
                        <Route
                          path="/admin/login"
                          element={
                            <Suspense fallback={<PageLoader />}>
                              <AdminLogin />
                            </Suspense>
                          }
                        />
                        <Route
                          path="/login"
                          element={
                            <Suspense fallback={<PageLoader />}>
                              <Login />
                            </Suspense>
                          }
                        />
                        <Route
                          path="/register"
                          element={
                            <Suspense fallback={<PageLoader />}>
                              <Register />
                            </Suspense>
                          }
                        />
                        <Route
                          path="/signup"
                          element={<Navigate to="/register" replace />}
                        />

                        {/* ─────────────────────────────────────────────────────── */}

                        {/* ─────────────────────────────────────────────────────── */}
                        {/* ADMIN PANEL, completely separated from public site. */}
                        {/* Protected by RequireAdmin. No public Layout wrapping. */}
                        {/* ─────────────────────────────────────────────────────── */}
                        <Route
                          path="/admin"
                          element={
                            <Suspense fallback={<PageLoader />}>
                              <RequireAdmin>
                                <ErrorBoundary boundaryName="admin">
                                  <AdminLayout />
                                </ErrorBoundary>
                              </RequireAdmin>
                            </Suspense>
                          }
                        >
                          {/* Dashboard */}
                          <Route index element={<AdminOverview />} />

                          {/* Worker safety: rule 4 travel approvals */}
                          <Route
                            path="travel-approvals"
                            element={<AdminTravelApprovals />}
                          />

                          {/* AI Assistant */}
                          <Route
                            path="ai-assistant"
                            element={<AdminAIAssistant />}
                          />

                          {/* Content */}
                          <Route path="learn" element={<AdminLearn />} />
                          <Route
                            path="translations"
                            element={<AdminTranslations />}
                          />
                          <Route
                            path="learn/wall-finishing"
                            element={<AdminWallFinishingLibrary />}
                          />
                          <Route
                            path="ai-learning"
                            element={<AdminAiLearningAssistant />}
                          />
                          <Route
                            path="dictionary"
                            element={<AdminConstructionDictionary />}
                          />
                          <Route path="legal" element={<AdminLegal />} />
                          <Route
                            path="contact"
                            element={<AdminContactMessages />}
                          />
                          <Route
                            path="partnership-inquiries"
                            element={<AdminPartnershipInquiries />}
                          />
                          <Route
                            path="marketplace-requests"
                            element={<AdminMarketplaceRequests />}
                          />
                          <Route path="feedback" element={<AdminFeedback />} />
                          <Route
                            path="price-submissions"
                            element={<AdminPriceSubmissions />}
                          />

                          {/* Color Library */}
                          <Route path="colors" element={<AdminColors />} />

                          {/* Media Library */}
                          <Route path="media" element={<AdminMedia />} />

                          {/* Calculators */}
                          <Route
                            path="estimation-config"
                            element={<AdminEstimationConfig />}
                          />
                          <Route
                            path="templates"
                            element={<AdminTemplates />}
                          />
                          <Route
                            path="estimation-products"
                            element={<AdminEstimationProducts />}
                          />
                          <Route
                            path="maintenance-profiles"
                            element={<AdminMaintenanceProfiles />}
                          />
                          <Route
                            path="macro-tracker"
                            element={<AdminMacroTracker />}
                          />
                          <Route
                            path="regional-cost-indices"
                            element={<AdminRegionalCostIndices />}
                          />
                          <Route
                            path="code-registry"
                            element={<AdminCodeRegistry />}
                          />
                          <Route
                            path="price-index"
                            element={<AdminPriceIndex />}
                          />
                          <Route
                            path="carbon-factors"
                            element={<AdminCarbonFactors />}
                          />
                          <Route
                            path="thermal-factors"
                            element={<AdminThermalFactors />}
                          />
                          <Route
                            path="reuse-factors"
                            element={<AdminReuseFactors />}
                          />
                          <Route
                            path="credit-profiles"
                            element={<AdminCreditProfiles />}
                          />
                          <Route
                            path="solar-panels"
                            element={<AdminSolarPanels />}
                          />
                          <Route
                            path="conversational-packs"
                            element={<AdminConversationalPacks />}
                          />
                          <Route
                            path="field-sync"
                            element={<AdminFieldSync />}
                          />
                          <Route
                            path="count-vision"
                            element={<AdminCountVision />}
                          />
                          {/* The drafting board every visitor draws on: heights,
                              opening size, autosave and the guided tour. */}
                          <Route
                            path="plan-studio"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminPlanStudio />
                              </Suspense>
                            }
                          />
                          {/* Plan ingestion: drawing -> extraction -> verified preset */}
                          <Route
                            path="presets"
                            element={<AdminPlanPresets />}
                          />
                          <Route
                            path="presets/new"
                            element={<AdminPlanPresetEditor />}
                          />
                          <Route
                            path="presets/:id"
                            element={<AdminPlanPresetEditor />}
                          />
                          <Route
                            path="solar-prices"
                            element={<AdminSolarPrices />}
                          />
                          <Route
                            path="cash-flow-templates"
                            element={<AdminCashFlowTemplates />}
                          />
                          <Route
                            path="labour-rates"
                            element={<AdminLabourRates />}
                          />
                          <Route
                            path="margin-presets"
                            element={<AdminMarginPresets />}
                          />
                          <Route path="defects" element={<AdminDefects />} />
                          <Route
                            path="estimation-materials"
                            element={<AdminEstimationMaterials />}
                          />
                          <Route
                            path="estimation-pricing"
                            element={<AdminEstimationPricing />}
                          />
                          <Route
                            path="estimation-estimates"
                            element={<AdminEstimationEstimates />}
                          />
                          <Route
                            path="estimation-audit"
                            element={<AdminEstimationAudit />}
                          />
                          <Route
                            path="learning-review"
                            element={<AdminLearningReview />}
                          />
                          <Route
                            path="intelligence-sources"
                            element={<AdminIntelligenceSources />}
                          />
                          <Route
                            path="intelligence-dashboard"
                            element={<AdminIntelligenceDashboard />}
                          />
                          {/* Phase 7, FRELUX AI API key administration */}
                          <Route path="api-keys" element={<AdminApiKeys />} />
                          {/* ARCHIE extension, Owner Social Brand Center */}
                          <Route
                            path="social-brand-center"
                            element={<AdminSocialBrandCenter />}
                          />
                          <Route
                            path="estimation-production"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminEstimationProduction />
                              </Suspense>
                            }
                          />
                          <Route
                            path="paint-engine-test"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminPaintEngineTest />
                              </Suspense>
                            }
                          />
                          <Route
                            path="tyrolene-config"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminTyroleneConfig />
                              </Suspense>
                            }
                          />
                          {/* Roof View imagery provider (Build-to-Roof Estimator) */}
                          <Route
                            path="roof-view"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminRoofView />
                              </Suspense>
                            }
                          />
                          <Route
                            path="paint-types"
                            element={<AdminPaintTypes />}
                          />
                          <Route
                            path="screeding"
                            element={<AdminScreedingMaterials />}
                          />
                          <Route
                            path="pop-materials"
                            element={<AdminPopMaterials />}
                          />
                          <Route
                            path="tile-materials"
                            element={<AdminTileMaterials />}
                          />

                          {/* Pricing */}
                          <Route path="pricing" element={<AdminPricing />} />
                          <Route
                            path="subscription_pricing"
                            element={<AdminSubscriptionPricing />}
                          />
                          <Route path="tax_rules" element={<AdminTaxRules />} />
                          <Route
                            path="web_vitals"
                            element={<AdminWebVitals />}
                          />
                          <Route
                            path="price-updater"
                            element={<AdminPriceUpdater />}
                          />
                          <Route
                            path="price-scan"
                            element={<AdminPriceScan />}
                          />
                          <Route
                            path="market-prices"
                            element={<AdminMarketPrices />}
                          />
                          <Route
                            path="labour-settings"
                            element={<AdminLabourSettings />}
                          />

                          {/* AI */}
                          <Route
                            path="ai-monetization"
                            element={<AdminAiMonetization />}
                          />
                          <Route
                            path="ai-settings"
                            element={<AdminAiSettings />}
                          />
                          <Route path="ads" element={<AdminAds />} />
                          <Route path="network-hub" element={<NetworkHub />} />
                          <Route
                            path="ad-manager"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdManager />
                              </Suspense>
                            }
                          />
                          <Route
                            path="rewarded-access"
                            element={<AdminRewardedAccess />}
                          />
                          <Route path="branding" element={<AdminBranding />} />
                          <Route
                            path="seasonal-decorations"
                            element={<AdminSeasonalDecor />}
                          />
                          <Route
                            path="header-images"
                            element={<AdminHeaderImages />}
                          />
                          <Route
                            path="pdf-branding"
                            element={<AdminPdfBranding />}
                          />

                          {/* Users */}
                          <Route path="users" element={<AdminUsers />} />
                          <Route
                            path="broadcasts"
                            element={<AdminBroadcasts />}
                          />
                          <Route
                            path="site-notifications"
                            element={<AdminSiteNotifications />}
                          />

                          {/* Analytics */}
                          <Route
                            path="analytics"
                            element={<AdminAnalytics />}
                          />
                          {/* Engines: what exists, what runs it, and a runner
                            for the engines no page calls yet. */}
                          <Route
                            path="engine-studio"
                            element={<AdminEngineStudio />}
                          />
                          <Route
                            path="integrations"
                            element={<AdminIntegrations />}
                          />

                          {/* Error Monitor */}
                          <Route
                            path="errors"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminErrors />
                              </Suspense>
                            }
                          />
                          <Route
                            path="system-health"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <SystemHealth />
                              </Suspense>
                            }
                          />
                          {/* Pro Connect */}
                          <Route
                            path="pro-connect"
                            element={<AdminProConnect />}
                          />
                          <Route
                            path="image-estimation"
                            element={<AdminImageEstimation />}
                          />
                          <Route
                            path="marketplace"
                            element={<AdminMarketplace />}
                          />
                          <Route path="finance" element={<AdminFinance />} />
                          <Route
                            path="blockchain"
                            element={<AdminBlockchain />}
                          />
                          <Route
                            path="business-ledger"
                            element={<AdminBusinessLedger />}
                          />
                          <Route
                            path="client-statement"
                            element={<AdminClientStatement />}
                          />
                          <Route
                            path="expense-ledger"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminExpenseLedger />
                              </Suspense>
                            }
                          />
                          <Route
                            path="supplier-ledger"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminSupplierLedger />
                              </Suspense>
                            }
                          />
                          <Route
                            path="suppliers"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminSuppliers />
                              </Suspense>
                            }
                          />
                          <Route
                            path="intelligence"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <PlatformAnalytics />
                              </Suspense>
                            }
                          />
                          <Route path="markets" element={<AdminMarkets />} />
                          <Route
                            path="listed-markets"
                            element={<AdminListedMarkets />}
                          />
                          <Route
                            path="site-intelligence"
                            element={<AdminSiteIntelligence />}
                          />
                          <Route
                            path="market-intelligence"
                            element={<AdminMarketIntelligence />}
                          />
                          <Route
                            path="price-pipeline"
                            element={<AdminPricePipeline />}
                          />
                          <Route
                            path="coverage-rates"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminCoverageRates />
                              </Suspense>
                            }
                          />
                          <Route
                            path="engine-config"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminEngineConfig />
                              </Suspense>
                            }
                          />
                          <Route
                            path="seo-location"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminSeoLocation />
                              </Suspense>
                            }
                          />
                          <Route path="rewards" element={<AdminRewards />} />
                          <Route
                            path="credits-ads"
                            element={<AdminCreditsAds />}
                          />

                          {/* Contractor Config */}
                          <Route
                            path="gallery-moderation"
                            element={<AdminGallery />}
                          />
                          <Route
                            path="case-studies"
                            element={<AdminCaseStudies />}
                          />
                          <Route
                            path="testimonials"
                            element={<AdminTestimonials />}
                          />
                          <Route
                            path="paint-comparison"
                            element={<AdminPaintComparison />}
                          />
                          <Route
                            path="material-prices"
                            element={<AdminMaterialPrices />}
                          />
                          <Route
                            path="surface-conditions"
                            element={<AdminSurfaceConditions />}
                          />
                          <Route
                            path="project-stages"
                            element={<AdminProjectStages />}
                          />
                          <Route
                            path="material-catalog"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminMaterialCatalog />
                              </Suspense>
                            }
                          />
                          <Route
                            path="timeline-templates"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminTimelineTemplates />
                              </Suspense>
                            }
                          />
                          <Route
                            path="quotation-settings"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminQuotationSettings />
                              </Suspense>
                            }
                          />
                          <Route
                            path="boq-templates"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminBoqTemplates />
                              </Suspense>
                            }
                          />

                          {/* SEO */}
                          <Route path="seo" element={<AdminSeo />} />
                          <Route
                            path="seo-performance"
                            element={<SeoPerformance />}
                          />

                          {/* System */}
                          <Route
                            path="typography"
                            element={<AdminTypography />}
                          />
                          <Route path="settings" element={<AdminSettings />} />
                          <Route
                            path="currency"
                            element={<AdminCurrencySettings />}
                          />

                          {/* AI Developer Studio (nested) */}
                          <Route path="studio" element={<StudioLayout />}>
                            <Route index element={<StudioOverview />} />
                            {/* Error analysis uses a dedicated component */}
                            <Route
                              path="error_analysis"
                              element={
                                <Suspense fallback={<PageLoader />}>
                                  <ErrorAnalysis />
                                </Suspense>
                              }
                            />
                            {/* All other tools, StudioDispatcher reads :toolSlug
                           and routes to StudioTool (chat/generation) or
                           StudioManagement (plugins/prompts/etc) */}
                            <Route path=":toolSlug" element={<StudioTool />} />
                          </Route>
                          <Route
                            path="feature-gates"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <AdminFeatureGates />
                              </Suspense>
                            }
                          />
                        </Route>

                        <Route element={<Layout />}>
                          <Route
                            path="/credits"
                            element={
                              <Suspense fallback={<PageLoader />}>
                                <CreditsPage />
                              </Suspense>
                            }
                          />
                          {/* Project intelligence routes */}
                          <Route path="/gallery" element={<Gallery />} />
                          <Route
                            path="/case-studies"
                            element={<CaseStudies />}
                          />
                          <Route
                            path="/learn/build-in-nigeria-from-abroad"
                            element={<BuildInNigeriaFromAbroad />}
                          />
                          <Route
                            path="/case-studies/:id"
                            element={<CaseStudyDetail />}
                          />
                          <Route
                            path="/properties"
                            element={
                              <RequireSession>
                                <PropertiesDashboard />
                              </RequireSession>
                            }
                          />
                          <Route
                            path="/gallery/new"
                            element={
                              <RequireSession>
                                <GalleryUpload />
                              </RequireSession>
                            }
                          />
                          <Route
                            path="/project-workspace"
                            element={
                              <RequireSession>
                                <ProjectWorkspace />
                              </RequireSession>
                            }
                          />
                          <Route
                            path="/project-workspace/:id"
                            element={
                              <RequireSession>
                                <ProjectDetail />
                              </RequireSession>
                            }
                          />
                          <Route
                            path="/project-workspace/:id/client-estimate/new"
                            element={
                              <RequireSession>
                                <ClientEstimateEditor />
                              </RequireSession>
                            }
                          />
                          <Route
                            path="/project-workspace/:id/client-estimate/:estimateId/edit"
                            element={
                              <RequireSession>
                                <ClientEstimateEditor />
                              </RequireSession>
                            }
                          />
                          <Route
                            path="/workspace-settings"
                            element={
                              <RequireSession>
                                <WorkspaceSettings />
                              </RequireSession>
                            }
                          />
                        </Route>
                        <Route
                          path="/invite/:token"
                          element={<AcceptInvitation />}
                        />

                        <Route
                          path="/estimate/:token"
                          element={<ClientEstimateView />}
                        />
                        {/* Fallback for unmatched admin routes */}
                        <Route path="/admin/*" element={<NotFound />} />
                      </LocaleAwareRoutes>
                    </BrowserRouter>
                  </WorkspaceProvider>
                </CreditsProvider>
              </NotificationsProvider>
            </ToastProvider>
          </GlobalSettingsProvider>
        </MarketProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
