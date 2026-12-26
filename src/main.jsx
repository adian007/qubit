import { Home, Dashboard, Shared, Commands } from "./workspace";
import { Security, Recovery } from "./identity";
import { Learn } from "./learn";
import { X, Plus, BookOpen } from "lucide-react";
import { useEffect, useState, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Tooltip } from "radix-ui";
import { Toaster, toast } from "sonner";
import { Tool, Modal, Form } from "./ui";
import { Library, SettingsPage, Account, Guide } from "./pages";
import { Composer } from "./composer";
import { Services, Docs } from "./resources";
import { client } from "./api";
import { pages, unlisted, getPage, authPage } from "./routes";
import { useTabs } from "./tabs";
import { Header, Footer } from "./header";
import { ErrorBoundary } from "./boundary";
import "./style.css";
import "./resources.css";
import "./ide.css";
function App() {
  const [page, route] = useState(getPage),
    [user, setUser] = useState(),
    [modal, show] = useState(null),
    [theme, setTheme] = useState(
      localStorage.theme === "light" ? "light" : "dark",
    );
  const { tabs, tab, ready, focus, patch, draft, add, close, reset } =
    useTabs(user);
  const dirty = tabs.some((t) => t.dirty);
  function closeTab(t) {
    if (t.dirty)
      confirm("Discard changes?", "This tab has unsaved edits.", () =>
        close(t.key),
      );
    else close(t.key);
  }
  function palette() {
    const commands = Object.fromEntries(
      Object.entries(pages)
        .filter(([id]) => !unlisted.includes(id))
        .map(([id, [name]]) => [name, () => (location.hash = id)]),
    );
    show({
      title: "Command palette",
      view: (
        <Commands
          close={() => show(null)}
          items={{ "New circuit": fresh, ...commands }}
        />
      ),
    });
  }
  function guide() {
    show({
      title: "Composer guide",
      view: (
        <>
          <Guide />
          <a className="textlink" href="#docs" onClick={() => show(null)}>
            <BookOpen />
            Open documentation
          </a>
        </>
      ),
    });
  }
  useEffect(() => {
    function key(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        palette();
      }
    }
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const pending = useRef(null);
  const [topic, setTopic] = useState(location.hash);
  const api = useMemo(() => client(user), [user]);
  useEffect(() => {
    client(null)("me")
      .then(setUser)
      .catch(() => {
        setUser(null);
        toast.error("Could not load account. Refresh to retry.");
      });
    const go = () => {
      const next = getPage();
      setTopic(location.hash);
      route(next);
      show(null);
      if (!authPage(next)) {
        const resume = pending.current;
        pending.current = null;
        if (resume?.authenticated && resume.to === location.hash)
          resume.after?.(resume.authenticated);
      }
      window.scrollTo(0, 0);
    };
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, []);
  useEffect(() => {
    document.title = pages[page][0] + " · Qubit";
  }, [page]);
  useEffect(() => {
    document.documentElement.dataset.theme = localStorage.theme = theme;
  }, [theme]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);
  function confirm(title, text, action, submit = "Discard changes") {
    show({
      title,
      view: (
        <Form
          submit={submit}
          danger
          action={async () => {
            await action();
            show(null);
          }}
        >
          <p>{text}</p>
        </Form>
      ),
    });
  }
  function open(item) {
    const existing = item.version && tabs.find((t) => t.id === item.id);
    if (existing) {
      focus(existing.key);
      location.hash = "composer";
      return;
    }
    const current = tabs.find((t) => t.key === tab);
    const apply = () => {
      add({ name: item.name, item, id: item.version ? item.id : null });
      location.hash = "composer";
    };
    if (current?.dirty && page === "docs")
      confirm(
        "Open example?",
        "Your edits will remain in the current tab.",
        apply,
        "Open new tab",
      );
    else apply();
  }
  function fresh() {
    open({ name: "Untitled circuit", n: 3, gates: [] });
  }
  function account(register = false, after) {
    if (!authPage(page))
      pending.current = { to: location.hash || "#home", after };
    location.hash = register ? "signup" : "login";
  }
  function authenticated(next) {
    setUser(next);
    if (!authPage(getPage())) return;
    if (pending.current) pending.current.authenticated = next;
    location.hash = pending.current?.to || "dashboard";
  }

  async function logout() {
    const leave = async () => {
      await api("logout", {});

      setUser(null);
      reset();
      location.hash = "composer";
    };
    if (dirty)
      confirm("Sign out?", "Unsaved changes will be lost.", leave, "Sign out");
    else
      try {
        await leave();
      } catch (e) {
        toast.error(e.message);
      }
  }
  const [deleted, detach] = useState(null);
  const props = {
    modalOpen: !!modal,
    deleted,
    detach,
    open,
    fresh,
    show,
    account,
    confirm,
    user,
    setUser,
    logout,
    api,
    page,

    dirty,
  };
  return (
    <Tooltip.Provider delayDuration={320}>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main").focus();
        }}
      >
        Skip to content
      </a>
      <Header
        {...{ page, user, theme, fresh, account, logout }}
        toggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
        openCommands={palette}
        openGuide={guide}
      />
      <main className="shell" id="main" tabIndex={-1}>
        {ready && (
          <div hidden={page !== "composer"}>
            <div className="tabsbar">
              {tabs.map((t) => (
                <div key={t.key} className={t.key === tab ? "current" : ""}>
                  <button onClick={() => focus(t.key)}>
                    {t.name}
                    {t.dirty ? " *" : ""}
                  </button>
                  <Tool
                    label={"Close " + t.name}
                    icon={X}
                    onClick={() => closeTab(t)}
                  />
                </div>
              ))}
              <Tool label="New tab" icon={Plus} onClick={fresh} />
            </div>
            {tabs.map((t) => (
              <div key={t.key} hidden={tab !== t.key}>
                <Composer
                  {...props}
                  initial={t.item}
                  active={tab === t.key}
                  page={tab === t.key ? page : "inactive"}
                  dirty={!!t.dirty}
                  mark={(dirty) => patch(t.key, { dirty })}
                  rename={(name, id) => patch(t.key, { name, id })}
                  draft={(item) => draft(t.key, item)}
                />
              </div>
            ))}
          </div>
        )}
        {page === "home" ? (
          <Home {...props} />
        ) : page === "dashboard" ? (
          <Dashboard {...props} />
        ) : page === "learn" ? (
          <Learn {...props} />
        ) : page === "shared" ? (
          <Shared key={topic} topic={topic} {...props} />
        ) : ["reset", "verify"].includes(page) ? (
          <Recovery {...props} topic={topic} />
        ) : authPage(page) ? (
          user !== undefined && (
            <Account
              {...props}
              register={page === "signup"}
              authenticated={authenticated}
              back={pending.current?.to}
            />
          )
        ) : page === "services" ? (
          <Services user={user} />
        ) : page === "docs" || page === "reference" ? (
          <Docs topic={topic} open={open} />
        ) : page === "settings" && user ? (
          <>
            <SettingsPage {...props} />
            <Security {...props} />
          </>
        ) : page !== "composer" && user !== undefined ? (
          <Library key={page} {...props} />
        ) : null}
      </main>
      {page !== "composer" && <Footer />}
      {modal && (
        <Modal title={modal.title} onClose={() => show(null)}>
          {modal.view}
        </Modal>
      )}
      <Toaster theme={theme} position="bottom-center" duration={2200} />
    </Tooltip.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
