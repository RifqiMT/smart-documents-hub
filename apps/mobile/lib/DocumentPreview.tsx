import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useEffect, useState } from "react";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { API_URL, api, getToken, type Document } from "./api";
import { colors, fonts, radius } from "./theme";
import { Button } from "./ui";

const IMAGE_EXT = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".bmp",
  ".jfif",
  ".tif",
  ".tiff",
  ".heic",
  ".heif",
]);
const TEXT_EXT = new Set([".txt", ".csv", ".rtf", ".html"]);
const OFFICE_EXT = new Set([".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".odt", ".ods", ".odp"]);

function extensionOf(doc: Pick<Document, "extension" | "original_filename">): string {
  const ext = (doc.extension || "").toLowerCase();
  if (ext.startsWith(".")) return ext;
  const name = (doc.original_filename || "").toLowerCase();
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx) : "";
}

function previewKind(doc: Document): "image" | "pdf" | "text" | "office" {
  const ext = extensionOf(doc);
  if (ext === ".pdf" || doc.mime_type === "application/pdf") return "pdf";
  if (IMAGE_EXT.has(ext) || (doc.mime_type || "").startsWith("image/")) return "image";
  if (TEXT_EXT.has(ext) || (doc.mime_type || "").startsWith("text/")) return "text";
  if (OFFICE_EXT.has(ext)) return "office";
  return "text";
}

async function cacheDocumentPath(doc: Document, path: string, suffix: string): Promise<string> {
  const token = await getToken();
  const dest = `${FileSystem.cacheDirectory || FileSystem.documentDirectory}sdh-${path}-${doc.id}${suffix}`;
  const result = await FileSystem.downloadAsync(`${API_URL}/documents/${doc.id}/${path}`, dest, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (result.status !== 200) throw new Error("Could not open the file");
  return result.uri;
}

export function previewDocument(
  id: string,
  filename: string,
  extension: string,
  mime = "application/octet-stream"
): Document {
  return {
    id,
    filename,
    original_filename: filename,
    mime_type: mime,
    extension,
    size_bytes: 0,
    kind: "converted",
    has_ocr: false,
    created_at: "",
  };
}

export function ViewOriginalButton({ document: doc }: { document: Document }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={8}>
        <Text style={{ color: colors.ink, textDecorationLine: "underline", fontSize: 13, fontFamily: fonts.medium }}>
          View original
        </Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: 56 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20 }}>
            <Text style={{ flex: 1, fontFamily: fonts.bold, fontSize: 18, color: colors.ink }} numberOfLines={1}>
              {doc.original_filename}
            </Text>
            <Pressable onPress={() => setOpen(false)} style={{ marginLeft: 12 }}>
              <Text style={{ color: colors.ink, fontFamily: fonts.semibold }}>Close</Text>
            </Pressable>
          </View>
          <OriginalPreview document={doc} />
        </View>
      </Modal>
    </>
  );
}

function OriginalPreview({ document: doc }: { document: Document }) {
  const kind = previewKind(doc);
  const [uri, setUri] = useState("");
  const [pdfUri, setPdfUri] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [showText, setShowText] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setBusy(true);
    setError("");
    setUri("");
    setPdfUri("");
    setText("");
    setShowText(false);

    (async () => {
      try {
        let nextPdf = "";
        let nextUri = "";

        if (kind === "image") {
          try {
            nextUri = await cacheDocumentPath(doc, "preview", ".jpg");
          } catch {
            nextUri = await cacheDocumentPath(doc, "view", extensionOf(doc) || ".bin");
          }
        } else if (kind === "pdf") {
          nextUri = await cacheDocumentPath(doc, "view", ".pdf");
          nextPdf = nextUri;
        } else if (kind === "office") {
          try {
            nextPdf = await cacheDocumentPath(doc, "preview-pdf", ".pdf");
            nextUri = nextPdf;
          } catch {
            try {
              nextUri = await cacheDocumentPath(doc, "view", extensionOf(doc) || ".bin");
            } catch {
              nextUri = "";
            }
          }
        } else {
          nextUri = await cacheDocumentPath(doc, "view", extensionOf(doc) || ".bin");
        }

        if (kind === "text" || kind === "office") {
          const result = await api.documentText(doc.id);
          if (!cancelled) setText(result.text || "");
        }

        if (!cancelled) {
          setPdfUri(nextPdf);
          setUri(nextUri);
          setShowText(kind === "office" && !nextPdf);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not open the file");
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [doc, kind]);

  async function openExternally(targetUri: string, mime?: string) {
    if (!targetUri) return;
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(targetUri, {
        mimeType: mime || doc.mime_type || undefined,
        dialogTitle: doc.original_filename,
      });
    }
  }

  if (busy) {
    return <Text style={{ marginTop: 24, paddingHorizontal: 20, color: colors.muted }}>Opening the original…</Text>;
  }
  if (error) {
    return <Text style={{ marginTop: 24, paddingHorizontal: 20, color: colors.stamp }}>{error}</Text>;
  }
  if (kind === "image" && uri) {
    return <Image source={{ uri }} style={{ flex: 1, marginTop: 16, backgroundColor: colors.white }} resizeMode="contain" />;
  }

  const blocks = splitPreviewBlocks(text);
  const canToggle = kind === "office" && Boolean(pdfUri) && Boolean(text);
  const preferText = kind === "text" || (kind === "office" && (showText || !pdfUri));

  return (
    <View style={{ flex: 1 }}>
      {canToggle ? (
        <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 20, paddingTop: 16 }}>
          <ToggleChip label="Pages" active={!showText} onPress={() => setShowText(false)} />
          <ToggleChip label="Extracted text" active={showText} onPress={() => setShowText(true)} />
        </View>
      ) : null}

      {preferText && text ? (
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          {blocks.map((block, index) => (
            <View
              key={index}
              style={{
                marginBottom: 16,
                padding: block.heading ? 14 : 0,
                borderRadius: radius.lg,
                backgroundColor: block.heading ? colors.white : "transparent",
                borderWidth: block.heading ? 1 : 0,
                borderColor: colors.rule,
              }}
            >
              {block.heading ? (
                <Text style={{ color: colors.stamp, fontFamily: fonts.semibold, fontSize: 13, marginBottom: 8 }}>
                  {block.heading}
                </Text>
              ) : null}
              <Text style={{ color: colors.ink, lineHeight: 22, fontSize: 15, fontFamily: fonts.regular }}>{block.body}</Text>
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={{ padding: 20, flex: 1 }}>
          <View
            style={{
              backgroundColor: colors.white,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: colors.rule,
              padding: 16,
            }}
          >
            <Text style={{ color: colors.muted, lineHeight: 22 }}>
              {kind === "pdf" || (kind === "office" && pdfUri)
                ? "Open the PDF preview on your device to read every page with layout preserved."
                : "No native preview was extracted from this file. Open the original on the device, or download it from the library."}
            </Text>
            {pdfUri || uri ? (
              <Button
                label={pdfUri ? "Open PDF preview" : "Open original"}
                tone="ink"
                onPress={() => void openExternally(pdfUri || uri, pdfUri ? "application/pdf" : undefined)}
                style={{ marginTop: 16 }}
              />
            ) : null}
          </View>
        </View>
      )}
    </View>
  );
}

function ToggleChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        borderRadius: radius.md,
        paddingHorizontal: 12,
        paddingVertical: 8,
        backgroundColor: active ? colors.ink : colors.white,
        borderWidth: 1,
        borderColor: colors.rule,
      }}
    >
      <Text style={{ color: active ? colors.paper : colors.ink, fontFamily: fonts.semibold, fontSize: 12 }}>{label}</Text>
    </Pressable>
  );
}

function splitPreviewBlocks(text: string): { heading: string; body: string }[] {
  if (!text.trim()) return [];
  const chunks = text.split(/\n(?=# )/);
  return chunks.map((chunk) => {
    const lines = chunk.split("\n");
    const heading = lines[0].startsWith("# ") ? lines[0].slice(2).trim() : "";
    const body = (heading ? lines.slice(1).join("\n") : chunk).trim();
    return { heading, body: body || "—" };
  });
}
