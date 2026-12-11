import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  createRouter,
  Outlet,
} from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";

import { Route as IndexRouteImport } from "./routes/index";
import { Route as AboutRouteImport } from "./routes/about";
import { Route as ContactRouteImport } from "./routes/contact";
import { Route as DashboardRouteImport } from "./routes/dashboard";
import { Route as FeaturesRouteImport } from "./routes/features";
import { Route as ForgotPasswordRouteImport } from "./routes/forgot-password";
import { Route as HowItWorksRouteImport } from "./routes/how-it-works";
import { Route as LoginRouteImport } from "./routes/login";
import { Route as PricingRouteImport } from "./routes/pricing";
import { Route as PrivacyRouteImport } from "./routes/privacy";
import { Route as ResetPasswordRouteImport } from "./routes/reset-password";
import { Route as SignupRouteImport } from "./routes/signup";
import { Route as TermsRouteImport } from "./routes/terms";
import { Route as DashboardIndexRouteImport } from "./routes/dashboard.index";
import { Route as DashboardAnalyticsRouteImport } from "./routes/dashboard.analytics";
import { Route as DashboardCourierRouteImport } from "./routes/dashboard.courier";
import { Route as DashboardInboxRouteImport } from "./routes/dashboard.inbox";
import { Route as DashboardOrdersRouteImport } from "./routes/dashboard.orders";
import { Route as DashboardProductsRouteImport } from "./routes/dashboard.products";
import { Route as DashboardProfitRouteImport } from "./routes/dashboard.profit";
import { Route as DashboardSettingsRouteImport } from "./routes/dashboard.settings";
import { Route as DashboardSubscriptionRouteImport } from "./routes/dashboard.subscription";

// GitHub Pages is a client-only demo. It intentionally has its own root and route
// tree so the export never imports TanStack Start's server runtime, auth middleware,
// protected account routes, or server-only API callbacks.
const StaticRootRoute = createRootRouteWithContext<{
  queryClient: QueryClient;
}>()({
  component: StaticRoot,
});

function StaticRoot() {
  const { queryClient } = StaticRootRoute.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <Toaster />
    </QueryClientProvider>
  );
}

const IndexRoute = IndexRouteImport.update({
  id: "/",
  path: "/",
  getParentRoute: () => StaticRootRoute,
} as any);
const AboutRoute = AboutRouteImport.update({
  id: "/about",
  path: "/about",
  getParentRoute: () => StaticRootRoute,
} as any);
const ContactRoute = ContactRouteImport.update({
  id: "/contact",
  path: "/contact",
  getParentRoute: () => StaticRootRoute,
} as any);
const DashboardRoute = DashboardRouteImport.update({
  id: "/dashboard",
  path: "/dashboard",
  getParentRoute: () => StaticRootRoute,
} as any);
const FeaturesRoute = FeaturesRouteImport.update({
  id: "/features",
  path: "/features",
  getParentRoute: () => StaticRootRoute,
} as any);
const ForgotPasswordRoute = ForgotPasswordRouteImport.update({
  id: "/forgot-password",
  path: "/forgot-password",
  getParentRoute: () => StaticRootRoute,
} as any);
const HowItWorksRoute = HowItWorksRouteImport.update({
  id: "/how-it-works",
  path: "/how-it-works",
  getParentRoute: () => StaticRootRoute,
} as any);
const LoginRoute = LoginRouteImport.update({
  id: "/login",
  path: "/login",
  getParentRoute: () => StaticRootRoute,
} as any);
const PricingRoute = PricingRouteImport.update({
  id: "/pricing",
  path: "/pricing",
  getParentRoute: () => StaticRootRoute,
} as any);
const PrivacyRoute = PrivacyRouteImport.update({
  id: "/privacy",
  path: "/privacy",
  getParentRoute: () => StaticRootRoute,
} as any);
const ResetPasswordRoute = ResetPasswordRouteImport.update({
  id: "/reset-password",
  path: "/reset-password",
  getParentRoute: () => StaticRootRoute,
} as any);
const SignupRoute = SignupRouteImport.update({
  id: "/signup",
  path: "/signup",
  getParentRoute: () => StaticRootRoute,
} as any);
const TermsRoute = TermsRouteImport.update({
  id: "/terms",
  path: "/terms",
  getParentRoute: () => StaticRootRoute,
} as any);

const DashboardIndexRoute = DashboardIndexRouteImport.update({
  id: "/",
  path: "/",
  getParentRoute: () => DashboardRoute,
} as any);
const DashboardAnalyticsRoute = DashboardAnalyticsRouteImport.update({
  id: "/analytics",
  path: "/analytics",
  getParentRoute: () => DashboardRoute,
} as any);
const DashboardCourierRoute = DashboardCourierRouteImport.update({
  id: "/courier",
  path: "/courier",
  getParentRoute: () => DashboardRoute,
} as any);
const DashboardInboxRoute = DashboardInboxRouteImport.update({
  id: "/inbox",
  path: "/inbox",
  getParentRoute: () => DashboardRoute,
} as any);
const DashboardOrdersRoute = DashboardOrdersRouteImport.update({
  id: "/orders",
  path: "/orders",
  getParentRoute: () => DashboardRoute,
} as any);
const DashboardProductsRoute = DashboardProductsRouteImport.update({
  id: "/products",
  path: "/products",
  getParentRoute: () => DashboardRoute,
} as any);
const DashboardProfitRoute = DashboardProfitRouteImport.update({
  id: "/profit",
  path: "/profit",
  getParentRoute: () => DashboardRoute,
} as any);
const DashboardSettingsRoute = DashboardSettingsRouteImport.update({
  id: "/settings",
  path: "/settings",
  getParentRoute: () => DashboardRoute,
} as any);
const DashboardSubscriptionRoute = DashboardSubscriptionRouteImport.update({
  id: "/subscription",
  path: "/subscription",
  getParentRoute: () => DashboardRoute,
} as any);

const DashboardRouteWithChildren = DashboardRoute._addFileChildren({
  DashboardIndexRoute,
  DashboardAnalyticsRoute,
  DashboardCourierRoute,
  DashboardInboxRoute,
  DashboardOrdersRoute,
  DashboardProductsRoute,
  DashboardProfitRoute,
  DashboardSettingsRoute,
  DashboardSubscriptionRoute,
} as any);

const staticRouteTree = StaticRootRoute._addFileChildren({
  IndexRoute,
  AboutRoute,
  ContactRoute,
  DashboardRoute: DashboardRouteWithChildren,
  FeaturesRoute,
  ForgotPasswordRoute,
  HowItWorksRoute,
  LoginRoute,
  PricingRoute,
  PrivacyRoute,
  ResetPasswordRoute,
  SignupRoute,
  TermsRoute,
} as any);

export function getRouter() {
  const queryClient = new QueryClient();

  return createRouter({
    routeTree: staticRouteTree,
    basepath: import.meta.env.BASE_URL,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });
}

export const getStaticRouter = getRouter;
