import * as monaco from "../node_modules/monaco-editor/esm/vs/editor/editor.api.js";
self.MonacoEnvironment = { getWorker: () => new Worker("/editor-worker.js") };
monaco.languages.register({ id: "qasm" });
monaco.languages.setMonarchTokensProvider("qasm", {
  tokenizer: {
    root: [
      [/\/\/.*/, "comment"],
      [
        /\b(OPENQASM|include|qubit|qreg|creg|bit|if|measure|reset|gate)\b/,
        "keyword",
      ],
      [/".*?"/, "string"],
      [/\b(pi|\d[\d.]*)/, "number"],
      [/[a-z]+/, "type"],
    ],
  },
});
export function mount(el, value, language, update) {
  const editor = monaco.editor.create(el, {
    value,
    language,
    theme:
      document.documentElement.dataset.theme === "light" ? "vs" : "vs-dark",
    automaticLayout: true,
    minimap: { enabled: false },
    fontSize: 14,
    readOnly: language === "python",
    scrollBeyondLastLine: false,
  });
  editor.onDidChangeModelContent(() => update(editor.getValue()));
  return () => {
    const model = editor.getModel();
    editor.dispose();
    model.dispose();
  };
}
