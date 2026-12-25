import { paletteOptions, palettes, type Palette } from "@/lib/palettes";
import { useText } from "../_components/language";
import { Icon } from "../_components/workspace-icons";

export function PalettePicker({
  value,
  busy,
  onChange,
}: {
  value: Palette;
  busy: boolean;
  onChange: (palette: Palette) => void;
}) {
  const t = useText();

  return (
    <div className="profile-preference-group profile-colors">
      <fieldset aria-disabled={busy}>
        <legend>{t("Colors")}</legend>
        <div className="profile-options">
          {paletteOptions.map((palette) => {
            const { label, light, dark } = palettes[palette];

            return (
              <label key={palette} className="profile-choice">
                <input
                  type="radio"
                  name="palette"
                  value={palette}
                  checked={value === palette}
                  onChange={() => onChange(palette)}
                />
                <span
                  className="profile-color-swatch"
                  aria-hidden="true"
                  style={{ backgroundImage: `linear-gradient(90deg, ${light} 50%, ${dark} 50%)` }}
                />
                <span>{t(label)}</span>
                <span className="profile-choice-check"><Icon name="check" /></span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
