import { useEffect, useRef } from "react";
import { toast } from "sonner";

// Keeps a saved project in step with the server: polls for other editors'
// revisions and autosaves local edits. Temporary failures are retried; only a
// final answer (conflict, revoked access, expired session) stops the loop.
export function useProjectSync(options) {
  const { api, circuit, project, changed, saving, auto, conflict, paused } =
    options;
  const latest = useRef(options),
    failures = useRef(0);
  latest.current = options;

  useEffect(() => {
    if (!project.id || !options.watching || conflict || paused) return;
    let live = true,
      timer;
    async function poll() {
      if (!document.hidden) {
        try {
          const row = await api("circuits/" + project.id);
          const now = latest.current;
          if (!live) return;
          if (!now.saving && row.version > now.project.version) {
            if (now.changed) now.stale(row);
            else now.sync(row);
          }
        } catch (e) {
          if (!live) return;
          if (!e.transient) return toast.error(e.message);
        }
      }
      if (live) timer = setTimeout(poll, 2000);
    }
    timer = setTimeout(poll, 2000);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [project.id, options.watching, api, conflict, paused]);

  useEffect(() => {
    if (!project.id || !auto || saving || !changed || conflict || paused)
      return;
    const delay = Math.min(1600 * 2 ** failures.current, 30000);
    const timer = setTimeout(async () => {
      latest.current.writing(true);
      try {
        const row = await api("circuits", { ...project, ...circuit });
        failures.current = 0;
        if (latest.current.project.id === row.id)
          latest.current.saved(row, circuit);
      } catch (e) {
        if (!e.transient) {
          latest.current.stop();
          toast.error(e.message);
        } else if (!failures.current++)
          toast.error(e.message + " Autosave will retry.");
      } finally {
        latest.current.writing(false);
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [api, circuit, project, changed, auto, saving, conflict, paused]);
}
