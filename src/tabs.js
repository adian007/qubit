import { useEffect, useRef, useState } from "react";
import { presets } from "../public/quantum";

// Open circuit tabs survive a reload. sessionStorage is scoped to one browser
// tab, and the key is scoped to the account so drafts never cross users.
const storageKey = (owner) => "qubit.tabs." + owner;

function load(owner) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey(owner)));
    if (saved?.tabs?.length && saved.tabs.every((t) => t.item?.gates))
      return saved;
  } catch {
    // Unreadable storage only means there is nothing to restore.
  }
  return null;
}

const blank = (key) => ({ key, item: presets[0], name: presets[0].name });

export function useTabs(user) {
  const [tabs, setTabs] = useState([blank(0)]),
    [tab, focus] = useState(0),
    [ready, setReady] = useState(false),
    serial = useRef(0),
    owner = useRef(null),
    drafts = useRef(new Map());

  useEffect(() => {
    if (user === undefined) return;
    const next = user?.id || 0;
    if (!ready) {
      const saved = load(next);
      if (saved) {
        setTabs(saved.tabs);
        focus(saved.tab);
        serial.current = Math.max(...saved.tabs.map((t) => t.key));
      }
      setReady(true);
    } else if (owner.current === 0 && next !== 0) {
      // Signing in adopts the anonymous drafts.
      sessionStorage.removeItem(storageKey(0));
    }
    owner.current = next;
  }, [user]);

  function persist() {
    if (!ready || owner.current === null) return;
    const list = tabs.map((t) => {
      const item = drafts.current.get(t.key) || t.item;
      return { key: t.key, name: t.name, id: t.id, dirty: t.dirty, item };
    });
    try {
      sessionStorage.setItem(
        storageKey(owner.current),
        JSON.stringify({ tab, tabs: list }),
      );
    } catch {
      // Storage may be full or disabled; editing still works in memory.
    }
  }
  useEffect(persist, [tabs, tab, ready]);

  const patch = (key, changes) =>
    setTabs((list) =>
      list.map((t) => (t.key === key ? { ...t, ...changes } : t)),
    );

  function draft(key, item) {
    drafts.current.set(key, item);
    persist();
  }

  function add(next) {
    const key = ++serial.current;
    setTabs((list) =>
      list.length === 1 && !list[0].dirty && list[0].key === 0
        ? [{ ...next, key }]
        : [...list, { ...next, key }],
    );
    focus(key);
  }

  function reset() {
    sessionStorage.removeItem(storageKey(owner.current));
    owner.current = 0;
    drafts.current.clear();
    const key = ++serial.current;
    setTabs([blank(key)]);
    focus(key);
  }

  function close(key) {
    drafts.current.delete(key);
    const index = tabs.findIndex((t) => t.key === key);
    const remaining = tabs.filter((t) => t.key !== key);
    if (!remaining.length) {
      const next = ++serial.current;
      setTabs([blank(next)]);
      focus(next);
      return;
    }
    setTabs(remaining);
    // Move to the neighbouring tab rather than jumping to the end.
    if (tab === key)
      focus(remaining[Math.min(index, remaining.length - 1)].key);
  }

  return { tabs, tab, ready, focus, patch, draft, add, close, reset };
}
