import Slider from "@react-native-community/slider";
import * as ImagePicker from "expo-image-picker";
import { StatusBar } from "expo-status-bar";
import React, { useState } from "react";
import { Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

/** Types */
type RGB = { r: number; g: number; b: number };
type Shade = { brand: string; line: string; shade: string; hex: string; undertone: "W" | "C" | "N" };
type Recs = { undertone: Shade["undertone"]; results: (Shade & { score: number })[] } | null;

/** Demo Shade Library */
const SHADE_LIBRARY: Shade[] = [
  { brand: "Fenty", line: "Pro Filt'r", shade: "120", hex: "#E9C8B4", undertone: "N" },
  { brand: "Fenty", line: "Pro Filt'r", shade: "190", hex: "#D7B49E", undertone: "W" },
  { brand: "Fenty", line: "Pro Filt'r", shade: "260", hex: "#C69E86", undertone: "N" },
  { brand: "Fenty", line: "Pro Filt'r", shade: "300", hex: "#B4846A", undertone: "W" },
  { brand: "Fenty", line: "Pro Filt'r", shade: "370", hex: "#8E5E43", undertone: "N" },
  { brand: "Fenty", line: "Pro Filt'r", shade: "420", hex: "#6B4A34", undertone: "W" },

  { brand: "MAC", line: "Studio Fix", shade: "NC15", hex: "#E8C9AE", undertone: "W" },
  { brand: "MAC", line: "Studio Fix", shade: "NW20", hex: "#E0BEAD", undertone: "C" },
  { brand: "MAC", line: "Studio Fix", shade: "NC25", hex: "#DBB394", undertone: "W" },
  { brand: "MAC", line: "Studio Fix", shade: "NW30", hex: "#C3947E", undertone: "C" },
  { brand: "MAC", line: "Studio Fix", shade: "NC42", hex: "#AF7F60", undertone: "W" },
  { brand: "MAC", line: "Studio Fix", shade: "NW45", hex: "#8A5A43", undertone: "C" },

  { brand: "NARS", line: "Sheer Glow", shade: "Gobi", hex: "#E6C4A6", undertone: "N" },
  { brand: "NARS", line: "Sheer Glow", shade: "Punjab", hex: "#D7B090", undertone: "W" },
  { brand: "NARS", line: "Sheer Glow", shade: "Stromboli", hex: "#C79574", undertone: "W" },
  { brand: "NARS", line: "Sheer Glow", shade: "Syracuse", hex: "#A56948", undertone: "N" },
  { brand: "NARS", line: "Sheer Glow", shade: "Macao", hex: "#8E5C3F", undertone: "W" },
  { brand: "NARS", line: "Sheer Glow", shade: "Mali", hex: "#6C4634", undertone: "N" },

  { brand: "Maybelline", line: "Fit Me", shade: "110", hex: "#EAD0BC", undertone: "C" },
  { brand: "Maybelline", line: "Fit Me", shade: "128", hex: "#D8B59D", undertone: "N" },
  { brand: "Maybelline", line: "Fit Me", shade: "220", hex: "#C79A7F", undertone: "W" },
  { brand: "Maybelline", line: "Fit Me", shade: "310", hex: "#B07E63", undertone: "N" },
  { brand: "Maybelline", line: "Fit Me", shade: "356", hex: "#7A4F39", undertone: "W" },
  { brand: "Maybelline", line: "Fit Me", shade: "375", hex: "#5F3C2F", undertone: "N" },
];

/** Color helpers */
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function hexToRgb(hex: string): RGB {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return m ? { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) } : { r: 0, g: 0, b: 0 };
}

function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function srgbToLinear(c: number) {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function rgbToXyz({ r, g, b }: RGB) {
  const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
  const x = R * 0.4124564 + G * 0.3575761 + B * 0.1804375;
  const y = R * 0.2126729 + G * 0.7151522 + B * 0.0721750;
  const z = R * 0.0193339 + G * 0.1191920 + B * 0.9503041;
  return { x, y, z };
}

function xyzToLab({ x, y, z }: { x: number; y: number; z: number }) {
  const Xn = 0.95047, Yn = 1.0, Zn = 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x / Xn), fy = f(y / Yn), fz = f(z / Zn);
  const L = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const b = 200 * (fy - fz);
  return { L, a, b };
}

function rgbToLab(rgb: RGB) {
  return xyzToLab(rgbToXyz(rgb));
}

function deltaE(lab1: { L: number; a: number; b: number }, lab2: { L: number; a: number; b: number }) {
  const dL = lab1.L - lab2.L;
  const da = lab1.a - lab2.a;
  const db = lab1.b - lab2.b;
  return Math.sqrt(dL * dL + da * da + db * db);
}

function inferUndertone(rgb: RGB): Shade["undertone"] {
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0;
  const d = max - min;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  const l = (max + min) / 2;
  if ((h >= 330 || h <= 30) && l > 0.3 && l < 0.8) return "C";
  if (h >= 40 && h <= 90) return "W";
  return "N";
}

function recommendShades(targetRgb: RGB, k = 6): Recs {
  const targetLab = rgbToLab(targetRgb);
  const targetUndertone = inferUndertone(targetRgb);
  const scored = SHADE_LIBRARY.map((s) => {
    const lab = rgbToLab(hexToRgb(s.hex));
    let score = deltaE(targetLab, lab);
    if (s.undertone === targetUndertone) score *= 0.9;
    return { ...s, score };
  })
    .sort((a, b) => a.score - b.score)
    .slice(0, k);
  return { undertone: targetUndertone, results: scored };
}

/** UI */
export default function Page() {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [r, setR] = useState<number>(200);
  const [g, setG] = useState<number>(160);
  const [b, setB] = useState<number>(130);
  const [recs, setRecs] = useState<Recs>(null);

  const rgb: RGB = { r, g, b };
  const hex = rgbToHex(rgb);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "We need access to your photos to load a picture.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 1,
    });
    if (!res.canceled) setImageUri(res.assets[0].uri);
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "We need camera access to take a photo.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 1 });
    if (!res.canceled) setImageUri(res.assets[0].uri);
  };

  const runMatch = () => setRecs(recommendShades(rgb));

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>SkinTone → Makeup Matcher</Text>
        <Text style={styles.paragraph}>
          Load a selfie (or inner forearm). Move the swatch sliders until the circle visually matches a clear patch of skin.
          Then tap <Text style={styles.bold}>Find Matches</Text>.
        </Text>

        {/* Photo */}
        <View style={styles.photoFrame}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.photo} resizeMode="cover" />
          ) : (
            <View style={styles.photoPlaceholder}>
              <Text style={styles.muted}>No image yet</Text>
            </View>
          )}
          <View style={[styles.swatch, { backgroundColor: hex }]} />
        </View>

        {/* Controls */}
        <View>
          <Text style={styles.sectionTitle}>Adjust swatch color</Text>
          <Text style={styles.hint}>Tip: match jawline/neck in indirect daylight; avoid shadows/highlights.</Text>

          <Row label={`R: ${r}`}>
            <Slider minimumValue={0} maximumValue={255} value={r} onValueChange={(v) => setR(Math.round(v))} />
          </Row>
          <Row label={`G: ${g}`}>
            <Slider minimumValue={0} maximumValue={255} value={g} onValueChange={(v) => setG(Math.round(v))} />
          </Row>
          <Row label={`B: ${b}`}>
            <Slider minimumValue={0} maximumValue={255} value={b} onValueChange={(v) => setB(Math.round(v))} />
          </Row>

          <View style={styles.rowButtons}>
            <Pill text="Take Photo" onPress={takePhoto} />
            <Pill text="Load from Photos" onPress={pickImage} />
            <Pill text="Find Matches" onPress={runMatch} />
          </View>

          <Text style={styles.selectedHex}>
            Selected HEX: <Text style={styles.bold}>{hex.toUpperCase()}</Text>
          </Text>
        </View>

        {/* Results */}
        {recs && (
          <View style={styles.results}>
            <Text style={styles.resultsTitle}>Recommended Shades</Text>
            <Text style={styles.resultsSub}>
              Detected undertone:{" "}
              <Text style={styles.bold}>
                {recs.undertone === "W" ? "Warm" : recs.undertone === "C" ? "Cool" : "Neutral"}
              </Text>
            </Text>

            {recs.results.map((s, idx) => (
              <View key={`${s.brand}-${s.shade}-${idx}`} style={styles.card}>
                <View style={styles.cardLeft}>
                  <View style={[styles.dot, { backgroundColor: s.hex }]} />
                  <View>
                    <Text style={styles.cardBrand}>{s.brand} • {s.line}</Text>
                    <Text style={styles.cardShade}>Shade {s.shade} ({s.undertone})</Text>
                  </View>
                </View>
                <Text style={styles.delta}>ΔE {s.score.toFixed(1)}</Text>
              </View>
            ))}

            <Text style={styles.caption}>
              ΔE is color distance (lower is closer). Always confirm in daylight and consider oxidization and coverage.
            </Text>
          </View>
        )}

        <View style={styles.footerBox}>
          <Text style={styles.sectionTitle}>Tips for Accuracy</Text>
          <Text style={styles.paragraphSmall}>• Indirect daylight • No heavy filters • Avoid flash • Clean lens • Match jawline/neck</Text>
          <Text style={styles.sectionTitle}>Privacy</Text>
          <Text style={styles.paragraphSmall}>All matching happens on-device. No images are uploaded.</Text>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
        <Text style={{ fontSize: 14, fontWeight: "600" }}>{label}</Text>
      </View>
      <View>{children}</View>
    </View>
  );
}

function Pill({ text, onPress }: { text: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.pill}>
      <Text style={{ color: "#fff", fontWeight: "700" }}>{text}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  container: { padding: 16 },
  title: { fontSize: 22, fontWeight: "800", marginBottom: 8 },
  paragraph: { fontSize: 15, color: "#374151", marginBottom: 12 },
  paragraphSmall: { fontSize: 13, color: "#374151", marginBottom: 8 },
  bold: { fontWeight: "700" },

  photoFrame: { borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: "#e5e7eb", marginBottom: 20 },
  photo: { width: "100%", aspectRatio: 3 / 4 },
  photoPlaceholder: { width: "100%", aspectRatio: 3 / 4, alignItems: "center", justifyContent: "center" },
  muted: { color: "#6b7280" },
  swatch: { position: "absolute", right: 12, top: 12, width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: "#fff" },

  rowButtons: { flexDirection: "row", gap: 10, marginTop: 8 },
  pill: { backgroundColor: "#111827", paddingVertical: 10, paddingHorizontal: 14, borderRadius: 9999 },

  results: { marginTop: 16 },
  resultsTitle: { fontSize: 18, fontWeight: "800", marginBottom: 6 },
  resultsSub: { fontSize: 13, color: "#374151", marginBottom: 6 },
  card: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12, marginBottom: 8, borderRadius: 16, borderWidth: 1, borderColor: "#e5e7eb" },
  cardLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: "#e5e7eb" },
  cardBrand: { fontWeight: "700" },
  cardShade: { color: "#6b7280" },
  delta: { color: "#6b7280" },

  sectionTitle: { fontSize: 16, fontWeight: "700", marginBottom: 6 },
  hint: { fontSize: 12, color: "#6b7280", marginBottom: 8 },
  selectedHex: { marginTop: 8, fontSize: 13, color: "#374151" },

  footerBox: { marginTop: 18, padding: 12, borderRadius: 16, backgroundColor: "#f9fafb", borderWidth: 1, borderColor: "#e5e7eb" },
});
