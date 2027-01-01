/**
 * Action menus: a short numbered list of things you can do right now, plus free-form typing.
 *
 * Any handler can offer a menu (search, a piece of scenery with several actions, a verb typed
 * with no target). Each option is just the command it stands for, so a menu is data and picking
 * an option is the same as typing it. Numbers are tagged ⟦opt|…⟧ so the web client makes them
 * clickable; over SSH they read as a plain numbered list.
 */
import { t as mk } from "./markup";
import type { Entity } from "./types";

export interface MenuOption {
  label: string;
  /** Optional visual heading; headings never consume a choice number. */
  group?: string;
  /** The command it runs, exactly as if typed. */
  cmd: string;
}

export interface Menu {
  title: string;
  options: MenuOption[];
  /** One line on what else they could type. */
  hint?: string;
}

/** Store the menu on the player and return its text. */
export function showMenu(me: Entity, menu: Menu): string {
  const options = menu.options.slice(0, 9);
  (me.attrs ??= {}).menu = { options: options.map((o) => o.cmd) };
  // A menu replaces any conversation in progress (numbers now pick from the menu).
  delete me.attrs.dialog;
  const lines = options.flatMap((o, i) => [
    ...(o.group && o.group !== options[i - 1]?.group ? [mk("sys", `${o.group}:`)] : []),
    `  ${mk("opt", `${i + 1}) ${o.label}`)}`,
  ]);
  return [menu.title, ...lines, ...(menu.hint ? [mk("note", menu.hint)] : [])].join("\n");
}

/** The command for a number picked from the player's open menu (and close it). */
export function pickFromMenu(me: Entity, n: number): string | undefined {
  const m = me.attrs?.menu as { options: string[] } | undefined;
  if (!m) return undefined;
  delete me.attrs!.menu;
  return m.options[n - 1];
}

export function closeMenu(me: Entity): void {
  if (me.attrs?.menu) delete me.attrs.menu;
}

export function hasMenu(me: Entity): boolean {
  return !!me.attrs?.menu;
}
