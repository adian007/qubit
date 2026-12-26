import {
  Workflow,
  Folder,
  History,
  PanelsTopLeft,
  BookOpen,
  Boxes,
  UserRound,
  GraduationCap,
  LayoutDashboard,
  Settings,
} from "lucide-react";

export const pages = {
  home: ["Home", Workflow],
  composer: ["Composer", Workflow],
  learn: ["Learn", GraduationCap],
  templates: ["Templates", PanelsTopLeft],
  docs: ["Docs", BookOpen],
  dashboard: ["Dashboard", LayoutDashboard],
  circuits: ["My circuits", Folder],
  history: ["Run history", History],
  services: ["Services", Boxes],
  settings: ["Settings", Settings],
  reference: ["Gate reference", BookOpen],
  shared: ["Shared circuit", Folder],
  verify: ["Verify email", UserRound],
  reset: ["Reset password", UserRound],
  login: ["Sign in", UserRound],
  signup: ["Create account", UserRound],
};

// Header navigation: building and learning first, then the personal library.
export const navigation = [
  ["composer", "learn", "templates", "docs"],
  ["dashboard", "circuits", "history"],
];

// Pages that only make sense when reached through a specific link.
export const unlisted = ["shared", "reset", "verify", "login", "signup"];

export const getPage = () => {
  const key = location.hash.slice(1).split("/")[0];
  if (key === "signin") return "login";
  return Object.hasOwn(pages, key) ? key : key ? "composer" : "home";
};

export const authPage = (page) => page === "login" || page === "signup";
