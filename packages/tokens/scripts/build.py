#!/usr/bin/env python3
"""Build Datum's draft token CSS and validate the explicitly listed color pairs.

Python 3.9+; standard library only. This is a deliberately small validator for
the token types used in this package, not a complete DTCG conformance validator.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCES = ("base", "light", "dark")
# Named palettes (docs/decisions/0063). The default's values are in base.tokens.json; each other one has a file,
# <name>.palette.tokens.json, which gives these colours for both themes, and no others: what a status or a chart
# series means is the same in every product.
DEFAULT_PALETTE = "moss"
PALETTES = ("blue",)
PALETTE_COLORS = ("accent", "canvas", "control-border", "frame", "hover", "info", "panel", "pressed", "raised",
                  "selected", "separator", "text-disabled", "text-primary", "text-secondary")
SUPPORTED_TYPES = {"color", "dimension", "fontFamily", "fontWeight", "duration", "cubicBezier", "number"}
ALIAS = re.compile(r"^\{([^{}]+)\}$")
GENERIC_FAMILIES = {"serif", "sans-serif", "monospace", "system-ui", "-apple-system", "ui-sans-serif", "ui-monospace"}


class TokenError(ValueError):
    """A source or generated-output validation failure."""


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise TokenError(f"Duplicate JSON key: {key}")
        result[key] = value
    return result


def load_source(name):
    path = ROOT / "tokens" / f"{name}.tokens.json"
    raw = path.read_bytes()
    try:
        data = json.loads(raw, object_pairs_hook=unique_keys)
    except (json.JSONDecodeError, UnicodeDecodeError) as error:
        raise TokenError(f"Invalid JSON in {path.name}: {error}") from error
    return data, hashlib.sha256(raw).hexdigest()


def flatten(group, prefix=(), inherited_type=None):
    if not isinstance(group, dict):
        raise TokenError(f"Group {'.'.join(prefix) or '<root>'} must be an object")
    token_type = group.get("$type", inherited_type)
    if "$value" in group:
        children = [key for key in group if not key.startswith("$")]
        if children:
            raise TokenError(f"Token {'.'.join(prefix)} also contains child groups/tokens")
        if not prefix or token_type not in SUPPORTED_TYPES:
            raise TokenError(f"Unsupported or missing type at {'.'.join(prefix)}: {token_type}")
        return {".".join(prefix): {"type": token_type, "value": group["$value"]}}
    result = {}
    for name, child in group.items():
        if name.startswith("$"):
            continue
        if not name or any(char in name for char in ".{}"):
            raise TokenError(f"Invalid token/group name: {name!r}")
        result.update(flatten(child, prefix + (name,), token_type))
    return result


def finite_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def validate_value(path, token_type, value):
    if token_type == "color":
        if not isinstance(value, dict) or value.get("colorSpace") != "srgb":
            raise TokenError(f"{path}: this generator supports only sRGB color objects")
        components = value.get("components")
        if not isinstance(components, list) or len(components) != 3:
            raise TokenError(f"{path}: color needs three sRGB components")
        if not all(finite_number(n) and 0 <= n <= 1 for n in components):
            raise TokenError(f"{path}: sRGB components must be finite numbers from 0 to 1")
        alpha = value.get("alpha", 1)
        if not finite_number(alpha) or alpha != 1:
            raise TokenError(f"{path}: this starter intentionally supports opaque colors only")
        # Do not silently change contrast through color quantization during CSS output.
        if any(abs(n * 255 - round(n * 255)) > 1e-8 for n in components):
            raise TokenError(f"{path}: this starter uses exact 8-bit sRGB components")
    elif token_type in {"dimension", "duration"}:
        units = {"px", "rem"} if token_type == "dimension" else {"ms", "s"}
        if not isinstance(value, dict) or value.get("unit") not in units:
            raise TokenError(f"{path}: unsupported {token_type} unit")
        if not finite_number(value.get("value")) or value["value"] < 0:
            raise TokenError(f"{path}: expected a finite, non-negative value")
    elif token_type == "fontFamily":
        families = [value] if isinstance(value, str) else value
        if not isinstance(families, list) or not families or not all(isinstance(x, str) and x for x in families):
            raise TokenError(f"{path}: expected a font name or non-empty list of names")
    elif token_type == "fontWeight":
        if not finite_number(value) or not 1 <= value <= 1000:
            raise TokenError(f"{path}: expected a numeric font weight from 1 to 1000")
    elif token_type == "cubicBezier":
        if not isinstance(value, list) or len(value) != 4 or not all(finite_number(n) for n in value):
            raise TokenError(f"{path}: expected four finite cubic-bezier coordinates")
        if not 0 <= value[0] <= 1 or not 0 <= value[2] <= 1:
            raise TokenError(f"{path}: cubic-bezier x coordinates must be from 0 to 1")
    elif token_type == "number" and not finite_number(value):
        raise TokenError(f"{path}: expected a finite number")


def resolve_all(tokens):
    resolved = {}

    def resolve(path, stack=()):
        if path in resolved:
            return resolved[path]
        if path not in tokens:
            raise TokenError(f"Missing alias target: {path}")
        if path in stack:
            raise TokenError("Alias cycle: " + " -> ".join(stack + (path,)))
        token = tokens[path]
        value = token["value"]
        match = ALIAS.fullmatch(value) if isinstance(value, str) else None
        if match:
            target = match.group(1)
            if target not in tokens:
                raise TokenError(f"{path}: missing alias target {target}")
            if tokens[target]["type"] != token["type"]:
                raise TokenError(f"{path}: alias type differs from {target}")
            value = resolve(target, stack + (path,))
        validate_value(path, token["type"], value)
        resolved[path] = value
        return value

    for path in sorted(tokens):
        resolve(path)
    return resolved


def css_name(path):
    return "--datum-" + path.replace(".", "-")


def number_text(value):
    return format(value, ".12g")


def color_hex(value):
    return "#" + "".join(f"{round(component * 255):02X}" for component in value["components"])


def css_value(token):
    value = token["value"]
    match = ALIAS.fullmatch(value) if isinstance(value, str) else None
    if match:
        return f"var({css_name(match.group(1))})"
    token_type = token["type"]
    if token_type == "color":
        return color_hex(value)
    if token_type in {"dimension", "duration"}:
        return number_text(value["value"]) + value["unit"]
    if token_type == "fontFamily":
        values = [value] if isinstance(value, str) else value
        return ", ".join(name if name in GENERIC_FAMILIES else json.dumps(name) for name in values)
    if token_type == "cubicBezier":
        return "cubic-bezier(" + ", ".join(number_text(n) for n in value) + ")"
    return number_text(value)


def css_block(selector, tokens, theme=None, indent=""):
    lines = [f"{indent}{selector} {{"]
    if theme:
        lines.append(f"{indent}  color-scheme: {theme};")
    lines.extend(f"{indent}  {css_name(path)}: {css_value(tokens[path])};" for path in sorted(tokens))
    lines.append(f"{indent}}}")
    return "\n".join(lines)


def generate_css(base, themes, palettes, source_hashes):
    header = [
        "/* Datum draft v0.2.0 — generated by scripts/build.py; edit tokens/*.tokens.json.",
        " * Activate on [data-datum]. Explicit theme and palette belong on that same root.",
        " * Token declarations only; no component behavior, reset, or font files.",
    ]
    for name in source_hashes:
        header.append(f" * Source {name}.tokens.json sha256: {source_hashes[name]}")
    header.append(" */")
    parts = ["\n".join(header), css_block(":where([data-datum])", base),
             "/* Named palettes: the colours a theme's roles point at, so each works in both themes, explicit or not. */",
             *(css_block(f':where([data-datum][data-datum-palette="{name}"])', tokens) for name, tokens in palettes.items()),
             "/* Light fallback; dark follows the user preference unless explicitly set. */",
             css_block(":where([data-datum])", themes["light"], "light")]
    auto = ':where([data-datum]:not([data-datum-theme="light"]):not([data-datum-theme="dark"]))'
    parts.append("@media (prefers-color-scheme: dark) {\n" + css_block(auto, themes["dark"], "dark", "  ") + "\n}")
    for theme in ("light", "dark"):
        parts.append(css_block(f':where([data-datum][data-datum-theme="{theme}"])', themes[theme], theme))
    return "\n\n".join(parts) + "\n"


def luminance(color):
    channels = color["components"]
    linear = [n / 12.92 if n <= 0.04045 else ((n + 0.055) / 1.055) ** 2.4 for n in channels]
    return sum(channel * weight for channel, weight in zip(linear, (0.2126, 0.7152, 0.0722)))


def contrast_ratio(foreground, background):
    a, b = sorted((luminance(foreground), luminance(background)))
    return (b + 0.05) / (a + 0.05)


def check_pairs(resolved):
    pairs = []
    surfaces = ("surface.frame", "surface.canvas", "surface.panel", "surface.raised", "selection.surface",
                "surface.hover", "surface.pressed")
    for foreground in ("text.primary", "text.secondary", "text.link"):
        pairs.extend((foreground, background, 4.5, "ordinary text") for background in surfaces)
    pairs.append(("action.primary-text", "action.primary", 4.5, "ordinary button text"))
    # Selected labels are the accent (docs/decisions/0018): on the object's tinted row, on a
    # lifted segment, and on the panel or frame a tab or toggle sits on.
    for background in ("selection.surface", "surface.raised", "surface.panel", "surface.frame", "surface.canvas"):
        pairs.append(("selection.text", background, 4.5, "ordinary selected text"))
    for foreground in ("line.control", "focus.ring"):
        pairs.extend((foreground, background, 3.0, "meaningful control or state indicator") for background in surfaces)
    pairs.append(("selection.indicator", "selection.surface", 3.0, "selected-state indicator"))
    # Segments mark selection on surface.raised, not selection.surface (docs/decisions/0007).
    pairs.append(("selection.indicator", "surface.raised", 3.0, "selected-state indicator"))
    for foreground in ("status.success", "status.warning", "status.error", "status.info"):
        pairs.extend((foreground, background, 4.5, "ordinary status text") for background in surfaces)
    # Chart marks sit on the structural surfaces (and hover, under a docked chart's cursor).
    # Separation between series is checked by the CVD validator; see docs/decisions/0005.
    chart_surfaces = ("surface.canvas", "surface.panel", "surface.raised", "surface.hover")
    for foreground in ("data.series-1", "data.series-2", "data.series-3"):
        pairs.extend((foreground, background, 3.0, "data mark") for background in chart_surfaces)
    for fill in ("progress.fill", "status.error"):
        pairs.append((fill, "progress.track", 3.0, "progress fill on its track"))
    pairs.extend(("progress.fill", background, 3.0, "progress fill") for background in chart_surfaces)
    # An inline bar has no track of its own (docs/decisions/0037): in a status bar its fill sits on
    # the frame, and in a status-bar button on the pressed surface too. An open status-bar button
    # draws the selection edge on the hover surface.
    pairs.extend(("progress.fill", background, 3.0, "progress fill") for background in ("surface.frame", "surface.pressed"))
    pairs.append(("selection.indicator", "surface.hover", 3.0, "selected-state indicator"))
    records = []
    for foreground, background, minimum, use in pairs:
        for path in (foreground, background):
            if path not in resolved:
                raise TokenError(f"Specified contrast role is missing: {path}")
            if not isinstance(resolved[path], dict) or resolved[path].get("colorSpace") != "srgb":
                raise TokenError(f"Specified contrast role must resolve to an sRGB color: {path}")
        ratio = contrast_ratio(resolved[foreground], resolved[background])
        records.append({
            "foreground": foreground,
            "background": background,
            "foreground_hex": color_hex(resolved[foreground]),
            "background_hex": color_hex(resolved[background]),
            "intended_use": use,
            "required_ratio": minimum,
            "measured_ratio": round(ratio, 6),
            # Compare the unrounded ratio, never its presentation value.
            "passes": ratio >= minimum,
        })
    return records


def outputs():
    source_hashes = {}
    sets = {}
    for name in SOURCES:
        data, source_hashes[name] = load_source(name)
        sets[name] = flatten(data)
    base = sets["base"]
    resolve_all(base)
    palettes = {}
    expected = {f"palette.{theme}.{color}" for theme in ("light", "dark") for color in PALETTE_COLORS}
    for name in PALETTES:
        source = f"{name}.palette"
        data, source_hashes[source] = load_source(source)
        palettes[name] = flatten(data)
        if set(palettes[name]) != expected:
            missing, extra = sorted(expected - set(palettes[name])), sorted(set(palettes[name]) - expected)
            raise TokenError(f"{source}: a palette gives exactly the colours in PALETTE_COLORS; missing {missing}, not allowed {extra}")
        for path, token in palettes[name].items():
            if token["type"] != "color":
                raise TokenError(f"{source}: {path} is not a colour")
    if set(sets["light"]) != set(sets["dark"]):
        raise TokenError("Light and dark themes must expose identical semantic token paths")
    for path in sets["light"]:
        if sets["light"][path]["type"] != sets["dark"][path]["type"]:
            raise TokenError(f"Theme type mismatch: {path}")
    all_paths = set(base) | set(sets["light"])
    names = [css_name(path) for path in all_paths]
    if len(names) != len(set(names)):
        raise TokenError("Token paths collide when converted to CSS custom-property names")
    report = {
        "system": "Datum", "version": "0.2.0", "status": "draft",
        "method": "WCAG relative luminance and contrast ratio; opaque exact 8-bit sRGB; unrounded ratios used for pass/fail",
        "scope": "Only the explicitly listed foreground/background pairs and uses. No complete component, state, interaction, or WCAG conformance claim.",
        "source_sha256": source_hashes,
        "base_token_count": len(base), "semantic_token_count_per_theme": len(sets["light"]),
        "themes": {}, "palettes": {name: {} for name in palettes},
    }
    failures = []
    for theme in ("light", "dark"):
        if set(base) & set(sets[theme]):
            raise TokenError(f"{theme}: semantic tokens must not overwrite foundation paths")
        # Every pair for every palette, so nobody has to reason about which pairs a colour touches.
        for name in (DEFAULT_PALETTE, *palettes):
            records = check_pairs(resolve_all({**base, **palettes.get(name, {}), **sets[theme]}))
            (report["themes"] if name == DEFAULT_PALETTE else report["palettes"][name])[theme] = records
            failures.extend(f"{name} {theme}: {r['foreground']} on {r['background']} ({r['measured_ratio']}:1; needs {r['required_ratio']}:1)" for r in records if not r["passes"])
    if failures:
        raise TokenError("Specified contrast pair failures:\n" + "\n".join(failures))
    report["pair_count"] = sum(len(records) for group in (report["themes"], *report["palettes"].values()) for records in group.values())
    report["all_specified_pairs_pass"] = True
    css = generate_css(base, {name: sets[name] for name in ("light", "dark")}, palettes, source_hashes)
    resolved = {name: {theme: resolve_all({**base, **palettes.get(name, {}), **sets[theme]}) for theme in ("light", "dark")}
                for name in (DEFAULT_PALETTE, *palettes)}
    resolved_themes = resolved[DEFAULT_PALETTE]
    semantic_paths = sorted(sets["light"])
    return {
        "datum.css": css,
        "contrast-report.json": json.dumps(report, indent=2, ensure_ascii=False) + "\n",
        "tokens.ts": generate_ts(base, resolved, semantic_paths, resolve_all(base)),
        "datum_imgui.h": generate_imgui(resolved_themes, resolve_all(base)),
    }, report


# --- Non-CSS consumers -------------------------------------------------------
# WebGL viewports (Babylon, map renderers) and canvas overlays cannot read CSS
# custom properties cheaply, and Dear ImGui cannot read CSS at all. Both get the
# same resolved values from the same sources, so a palette change reaches every
# consumer from one edit.

def plain_value(token_type, value):
    if token_type == "color":
        return color_hex(value)
    if token_type in {"dimension", "duration"}:
        return number_text(value["value"]) + value["unit"]
    if token_type == "fontFamily":
        return [value] if isinstance(value, str) else list(value)
    return value


def generate_ts(base, resolved_palettes, semantic_paths, resolved_base):
    def obj(paths, resolved, types):
        return {path: plain_value(types[path]["type"], resolved[path]) for path in paths}
    def both(resolved_themes):
        return {theme: obj(semantic_paths, resolved_themes[theme], {**base, **{p: {"type": "color"} for p in semantic_paths}})
                for theme in ("light", "dark")}
    themes = both(resolved_palettes[DEFAULT_PALETTE])
    others = {name: both(resolved) for name, resolved in resolved_palettes.items() if name != DEFAULT_PALETTE}
    foundations = obj(sorted(p for p in base if not p.startswith("palette.")), resolved_base, base)
    lines = [
        "// Datum — generated by packages/tokens/scripts/build.py; edit tokens/*.tokens.json.",
        "// Resolved values for consumers that cannot read CSS custom properties",
        "// (WebGL/canvas viewports, map styles). UI chrome should use the CSS variables.",
        "",
        f"export const foundations = {json.dumps(foundations, indent=2, ensure_ascii=False)} as const;",
        "",
        f"/** Each role in the default palette, {DEFAULT_PALETTE}. */",
        f"export const themes = {json.dumps(themes, indent=2, ensure_ascii=False)} as const;",
        "",
        "/** Each role in every palette (docs/decisions/0063): `palettes.blue.dark['action.primary']`. */",
        "export const palettes = {",
        f"  {DEFAULT_PALETTE}: themes,",
        *(f"  {name}: {json.dumps(values, indent=2, ensure_ascii=False)}," for name, values in others.items()),
        "} as const;",
        "",
        "export type PaletteName = keyof typeof palettes;",
        "export type ThemeName = keyof typeof themes;",
        "export type SemanticToken = keyof typeof themes.light;",
        "",
        "/** CSS custom-property name for a token path, e.g. cssVar('surface.panel'). */",
        "export function cssVar(path: SemanticToken | keyof typeof foundations): string {",
        "  return `var(--datum-${path.replace(/\\./g, '-')})`;",
        "}",
        "",
    ]
    return "\n".join(lines)


IMGUI_COLORS = (
    # ImGuiCol name, semantic token. Names follow Dear ImGui 1.92 (TabSelected,
    # NavCursor); older aliases such as TabActive map onto the same slots.
    ("Text", "text.primary"), ("TextDisabled", "text.disabled"),
    ("WindowBg", "surface.panel"), ("ChildBg", "surface.panel"), ("PopupBg", "surface.raised"),
    ("Border", "line.divider"), ("FrameBg", "surface.canvas"),
    ("FrameBgHovered", "surface.hover"), ("FrameBgActive", "surface.pressed"),
    ("TitleBg", "surface.canvas"), ("TitleBgActive", "surface.canvas"), ("TitleBgCollapsed", "surface.canvas"),
    ("MenuBarBg", "surface.canvas"), ("ScrollbarBg", "surface.panel"),
    ("ScrollbarGrab", "line.divider"), ("ScrollbarGrabHovered", "line.control"), ("ScrollbarGrabActive", "line.control"),
    ("CheckMark", "selection.indicator"), ("SliderGrab", "line.control"), ("SliderGrabActive", "action.primary"),
    ("Button", "surface.raised"), ("ButtonHovered", "surface.hover"), ("ButtonActive", "surface.pressed"),
    ("Header", "selection.surface"), ("HeaderHovered", "surface.hover"), ("HeaderActive", "surface.pressed"),
    ("Separator", "line.divider"), ("SeparatorHovered", "line.control"), ("SeparatorActive", "focus.ring"),
    ("ResizeGrip", "line.divider"), ("ResizeGripHovered", "line.control"), ("ResizeGripActive", "focus.ring"),
    ("Tab", "surface.canvas"), ("TabHovered", "surface.hover"), ("TabSelected", "surface.panel"),
    ("TabSelectedOverline", "selection.indicator"), ("TabDimmed", "surface.canvas"),
    ("TabDimmedSelected", "surface.panel"), ("TabDimmedSelectedOverline", "line.control"),
    ("DockingPreview", "selection.indicator"), ("DockingEmptyBg", "surface.canvas"),
    ("PlotLines", "data.series-1"), ("PlotLinesHovered", "data.series-2"),
    ("PlotHistogram", "data.series-1"), ("PlotHistogramHovered", "data.series-2"),
    ("TableHeaderBg", "surface.raised"), ("TableBorderStrong", "line.control"), ("TableBorderLight", "line.divider"),
    ("TextLink", "text.link"), ("TextSelectedBg", "selection.surface"),
    ("DragDropTarget", "focus.ring"), ("NavCursor", "focus.ring"),
)


def generate_imgui(resolved_themes, resolved_base):
    def px(path):
        return number_text(resolved_base[path]["value"]) + ".0f"

    def vec4(color):
        r, g, b = (format(c, ".6f") + "f" for c in color["components"])
        return f"ImVec4({r}, {g}, {b}, 1.0f)"

    out = [
        "// Datum — generated by packages/tokens/scripts/build.py; edit tokens/*.tokens.json.",
        "// Best-effort mapping of DATUM semantic roles onto Dear ImGui (written against 1.92).",
        "// ImGui has no hover-only/focus-visible distinction, per-control radius, or",
        "// logical-property layout, so this is an approximation: review it in the app.",
        f"// The {DEFAULT_PALETTE} palette only.",
        "#pragma once",
        "#include \"imgui.h\"",
        "",
        "namespace datum {",
        "",
        "enum class Theme { Light, Dark };",
        "",
        "inline void ApplyImGuiStyle(ImGuiStyle& style, Theme theme) {",
        f"    style.WindowRounding = {px('radius.structural')};",
        f"    style.ChildRounding = {px('radius.structural')};",
        f"    style.FrameRounding = {px('radius.control')};",
        f"    style.GrabRounding = {px('radius.control')};",
        f"    style.TabRounding = {px('radius.control')};",
        f"    style.PopupRounding = {px('radius.overlay')};",
        f"    style.ScrollbarRounding = {px('radius.control')};",
        f"    style.WindowBorderSize = {px('stroke.structural')};",
        f"    style.FrameBorderSize = {px('stroke.structural')};",
        f"    style.PopupBorderSize = {px('stroke.structural')};",
        f"    style.TabBarBorderSize = {px('stroke.structural')};",
        f"    style.TabBarOverlineSize = {px('stroke.active')};",
        f"    style.WindowPadding = ImVec2({px('space.8')}, {px('space.8')});",
        f"    style.FramePadding = ImVec2({px('space.8')}, {px('space.4')});",
        f"    style.ItemSpacing = ImVec2({px('space.8')}, {px('space.4')});",
        f"    style.ItemInnerSpacing = ImVec2({px('space.4')}, {px('space.4')});",
        f"    style.CellPadding = ImVec2({px('space.8')}, {px('space.4')});",
        "",
        "    ImVec4* c = style.Colors;",
        "    if (theme == Theme::Dark) {",
    ]
    for theme in ("dark", "light"):
        if theme == "light":
            out.append("    } else {")
        resolved = resolved_themes[theme]
        out.extend(f"        c[ImGuiCol_{slot}] = {vec4(resolved[token])};  // {token}" for slot, token in IMGUI_COLORS)
        out.append("        c[ImGuiCol_ModalWindowDimBg] = ImVec4(0.0f, 0.0f, 0.0f, 0.45f);")
        out.append("        c[ImGuiCol_NavWindowingDimBg] = ImVec4(0.0f, 0.0f, 0.0f, 0.35f);")
    out.extend(["    }", "}", "", "}  // namespace datum", ""])
    return "\n".join(out)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Validate sources and fail if committed generated output differs; do not write")
    args = parser.parse_args()
    try:
        generated, report = outputs()
        if args.check:
            for name, expected in generated.items():
                path = ROOT / "dist" / name
                if not path.is_file() or path.read_bytes() != expected.encode("utf-8"):
                    raise TokenError(f"Generated output differs or is absent: dist/{name}. Run python3 scripts/build.py")
        else:
            (ROOT / "dist").mkdir(parents=True, exist_ok=True)
            for name, content in generated.items():
                (ROOT / "dist" / name).write_bytes(content.encode("utf-8"))
        verb = "Checked" if args.check else "Built"
        print(f"{verb} Datum draft v0.2.0: {report['base_token_count']} foundation tokens, {report['semantic_token_count_per_theme']} semantic tokens per theme.")
        print(f"Alias/type checks passed; {report['pair_count']} specified opaque sRGB contrast pairs passed. This is not a complete accessibility audit.")
        print("Generated outputs are deterministic UTF-8/LF. " + ("Committed outputs match." if args.check else "Wrote dist/datum.css, contrast-report.json, tokens.ts and datum_imgui.h."))
    except (TokenError, OSError) as error:
        print(f"Datum build failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
