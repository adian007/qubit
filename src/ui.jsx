import { useState } from "react";
import { Tooltip, Dialog, DropdownMenu as Menu, Select } from "radix-ui";
import { X, Check, ChevronDown } from "lucide-react";
export { Menu };
export function Tip({ text, children }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tip" sideOffset={7}>
          {text}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
export function Tool({ label, icon: Icon, ...props }) {
  return (
    <Tip text={label}>
      <button className="tool" aria-label={label} {...props}>
        <Icon />
      </button>
    </Tip>
  );
}
export function Dropdown({ trigger, children, align = "start" }) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align={align}
          sideOffset={7}
          collisionPadding={10}
          className="popup"
        >
          {children}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
export function Choice({ label, options, value, onChange, ...props }) {
  return (
    <Select.Root value={String(value)} onValueChange={onChange}>
      <Select.Trigger aria-label={label} {...props}>
        <Select.Value />
        <ChevronDown size={14} />
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          className="popup"
          position="popper"
          sideOffset={5}
          collisionPadding={6}
        >
          <Select.Viewport>
            {options.map(([id, name]) => (
              <Select.Item key={id} value={String(id)}>
                <Select.ItemText>{name}</Select.ItemText>
                <Select.ItemIndicator>
                  <Check size={14} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
export function Modal({ title, onClose, children }) {
  return (
    <Dialog.Root open onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal" aria-describedby={undefined}>
          <Dialog.Close className="tool close" aria-label="Close">
            <X />
          </Dialog.Close>
          <Dialog.Title>{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Form({ submit, action, children, id, danger }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function send(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    try {
      await action(Object.fromEntries(new FormData(form)), form);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form id={id} onSubmit={send}>
      {children}
      {error && <p role="alert">{error}</p>}
      <button
        type="submit"
        className={danger ? "danger" : "primary"}
        disabled={busy}
      >
        {busy ? "Working…" : submit}
      </button>
    </form>
  );
}
export const range = (n) => Array.from({ length: n }, (_, i) => i);
export const number = (n) => n.toLocaleString("en-US");
