import {
  Command,
  CircleHelp,
  Moon,
  Sun,
  Menu as Bars,
  ChevronDown,
  LogOut,
  Settings,
  Plus,
} from "lucide-react";
import { Tool, Menu, Dropdown } from "./ui";
import { pages, navigation, authPage } from "./routes";

function PageLink({ id, page, ...props }) {
  const [name, Icon] = pages[id];
  const current = id === page || (page === "reference" && id === "docs");
  return (
    <a href={"#" + id} aria-current={current ? "page" : undefined} {...props}>
      <Icon />
      {name}
    </a>
  );
}

export function Header({
  page,
  user,
  theme,
  toggleTheme,
  openCommands,
  openGuide,
  fresh,
  account,
  logout,
}) {
  return (
    <header>
      <div className="shell">
        <Dropdown
          trigger={
            <button id="menu" className="tool" aria-label="Menu">
              <Bars />
            </button>
          }
        >
          {navigation.flat().map((id) => (
            <Menu.Item key={id} asChild>
              <PageLink id={id} page={page} />
            </Menu.Item>
          ))}
          <Menu.Item onSelect={fresh}>
            <Plus />
            New circuit
          </Menu.Item>
        </Dropdown>
        <a href="#home" className="brand">
          <img src="/logo.svg" width="30" height="30" alt="" />
          Qubit
        </a>
        <nav aria-label="Main">
          {navigation.map((group, i) => (
            <div key={i}>
              {group.map((id) => (
                <PageLink key={id} id={id} page={page} />
              ))}
            </div>
          ))}
        </nav>
        <span className="right" />
        <Tool icon={Command} label="Commands · Ctrl K" onClick={openCommands} />
        <Tool label="Composer guide" icon={CircleHelp} onClick={openGuide} />
        <Tool
          label={theme === "dark" ? "Light theme" : "Dark theme"}
          icon={theme === "dark" ? Sun : Moon}
          onClick={toggleTheme}
        />
        <span className="sep" />
        {user ? (
          <Dropdown
            align="end"
            trigger={
              <button className="plain" id="identity">
                <span className="avatar">{user.display[0].toUpperCase()}</span>
                <span>{user.display}</span>
                <ChevronDown size={14} />
              </button>
            }
          >
            <Menu.Item asChild>
              <a href="#settings">
                <Settings />
                Settings
              </a>
            </Menu.Item>
            <Menu.Item onSelect={logout}>
              <LogOut />
              Sign out
            </Menu.Item>
          </Dropdown>
        ) : (
          <button id="login" onClick={() => account(page === "login")}>
            {authPage(page) && page === "login" ? "Create account" : "Sign in"}
          </button>
        )}
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer>
      <div className="shell">
        <span>
          Qubit · teaching and experimentation, not hardware calibration
        </span>
        <a href="#docs">Docs</a>
        <a href="#reference">Gate reference</a>
        <a href="#services">Services and status</a>
      </div>
    </footer>
  );
}
