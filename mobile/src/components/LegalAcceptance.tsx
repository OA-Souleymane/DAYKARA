
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";

import {
  Check,
  ShieldCheck,
  FileText,
  X,
  RefreshCw,
} from "lucide-react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import RenderHTML from "react-native-render-html";

import {
  getLegalDocuments,
  getRequiredLegalTypes,
  type LegalRole,
  LEGAL_LABELS,
  type LegalDocument,
  type LegalType,
} from "../services/legal-documents.service";

type Props = {
  role?: LegalRole;
  onChange: (documentIds: string[]) => void;
  disabled?: boolean;
};

const ACCEPTANCE_LABELS: Record<LegalType, string> = {
  TERMS_OF_USE: "J’accepte les conditions générales d’utilisation.",
  SAFETY_CHARTER: "J’accepte la charte de sécurité.",
  PRIVACY_POLICY:
    "Je reconnais avoir pris connaissance de la politique de confidentialité.",
};

export default function LegalAcceptance({
  role = "PROVIDER",
  onChange,
  disabled = false,
}: Props) {
  const { width } = useWindowDimensions();

  const [documents, setDocuments] = useState<LegalDocument[]>([]);
  const [acceptedIds, setAcceptedIds] = useState<string[]>([]);

  const [selectedDocument, setSelectedDocument] =
    useState<LegalDocument | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;

    const loadDocuments = async () => {
      setLoading(true);
      setError("");
      setDocuments([]);
      setAcceptedIds([]);
      setSelectedDocument(null);
      onChange([]);

      try {
        const data = await getLegalDocuments();

        if (!active) return;

        if (!Array.isArray(data)) {
          throw new Error(
            "Format de réponse juridique incorrect."
          );
        }

        console.log(
          "[LegalAcceptance] Documents reçus :",
          data.map((doc) => ({
            id: doc.id,
            type: doc.type,
            version: doc.version,
          }))
        );

        const requiredTypes = getRequiredLegalTypes(role);
        const orderedDocuments: LegalDocument[] = [];

        for (const type of requiredTypes) {
          const matches = data.filter(
            (doc) => doc?.type === type
          );

          if (matches.length !== 1) {
            throw new Error(
              `Document absent ou en double : ${LEGAL_LABELS[type]}`
            );
          }

          const document = matches[0];

          if (
            !document.id ||
            !document.version ||
            typeof document.content !== "string" ||
            !document.content.trim()
          ) {
            throw new Error(
              `Document incomplet : ${LEGAL_LABELS[type]}`
            );
          }

          orderedDocuments.push(document);
        }

        if (
          new Set(orderedDocuments.map((doc) => doc.id))
            .size !== requiredTypes.length
        ) {
          throw new Error(
            "Identifiants des documents incorrects."
          );
        }

        setDocuments(orderedDocuments);
      } catch (err: unknown) {
        if (!active) return;

        const message =
          err instanceof Error
            ? err.message
            : "Impossible de charger les documents.";

        console.error("[LegalAcceptance]", message);
        setError(message);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadDocuments();

    return () => {
      active = false;
    };
  }, [retry, onChange, role]);

  const toggleDocument = (id: string) => {
    if (disabled || loading || error) return;

    const nextIds = acceptedIds.includes(id)
      ? acceptedIds.filter((item) => item !== id)
      : [...acceptedIds, id];

    setAcceptedIds(nextIds);
    onChange(nextIds);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ShieldCheck size={20} color="#2563EB" />

        <Text style={styles.title}>
          Documents juridiques
        </Text>
      </View>

      <Text style={styles.description}>
        Veuillez consulter et valider les documents
        suivants avant de continuer.
      </Text>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator
            size="small"
            color="#2563EB"
          />

          <Text style={styles.loadingText}>
            Chargement des documents...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>
            {error}
          </Text>

          <TouchableOpacity
            style={styles.retryButton}
            disabled={disabled}
            onPress={() => setRetry((n) => n + 1)}
          >
            <RefreshCw size={15} color="#2563EB" />

            <Text style={styles.retryText}>
              Réessayer
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        documents.map((document) => {
          const checked = acceptedIds.includes(
            document.id
          );

          return (
            <View
              key={document.id}
              style={styles.documentRow}
            >
              <TouchableOpacity
                style={[
                  styles.checkbox,
                  checked && styles.checkboxActive,
                ]}
                disabled={disabled}
                onPress={() =>
                  toggleDocument(document.id)
                }
                accessibilityRole="checkbox"
                accessibilityLabel={
                  ACCEPTANCE_LABELS[document.type]
                }
                accessibilityState={{
                  checked,
                  disabled,
                }}
              >
                {checked && (
                  <Check
                    size={15}
                    color="#FFFFFF"
                    strokeWidth={3}
                  />
                )}
              </TouchableOpacity>

              <View style={styles.documentBody}>
                <TouchableOpacity
                  disabled={disabled}
                  onPress={() =>
                    toggleDocument(document.id)
                  }
                >
                  <Text style={styles.documentText}>
                    {ACCEPTANCE_LABELS[document.type]}
                  </Text>
                </TouchableOpacity>

                <View style={styles.documentFooter}>
                  <TouchableOpacity
                    style={styles.readButton}
                    onPress={() =>
                      setSelectedDocument(document)
                    }
                  >
                    <FileText
                      size={13}
                      color="#2563EB"
                    />

                    <Text style={styles.readText}>
                      Lire le document
                    </Text>
                  </TouchableOpacity>

                  <Text style={styles.version}>
                    V. {document.version}
                  </Text>
                </View>
              </View>
            </View>
          );
        })
      )}

      {!loading && !error && documents.length === getRequiredLegalTypes(role).length && (
        <Text style={styles.counter}>
          {acceptedIds.length}/{documents.length} documents validés
        </Text>
      )}

      <Modal
        visible={selectedDocument !== null}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() =>
          setSelectedDocument(null)
        }
      >
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleBox}>
              <Text style={styles.modalTitle}>
                {selectedDocument?.title}
              </Text>

              <Text style={styles.version}>
                Version {selectedDocument?.version}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() =>
                setSelectedDocument(null)
              }
              accessibilityLabel="Fermer le document"
            >
              <X size={22} color="#0F172A" />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.modalContent}
            showsVerticalScrollIndicator
          >
            {selectedDocument && (
              <RenderHTML
                contentWidth={Math.max(1, width - 40)}
                source={{
                  html: selectedDocument.content,
                }}
                ignoredDomTags={[
                  "script",
                  "iframe",
                  "object",
                  "embed",
                  "style",
                  "img",
                  "video",
                  "audio",
                  "form",
                  "input",
                  "link",
                ]}
                renderersProps={{
                  a: {
                    onPress: () => {},
                  },
                }}
                baseStyle={{
                  color: "#334155",
                  fontSize: 14,
                  lineHeight: 23,
                }}
                tagsStyles={{
                  h1: {
                    fontSize: 22,
                    color: "#0F172A",
                  },
                  h2: {
                    fontSize: 18,
                    color: "#0F172A",
                    marginTop: 18,
                  },
                  p: {
                    marginBottom: 10,
                  },
                }}
              />
            )}
          </ScrollView>

          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() =>
                setSelectedDocument(null)
              }
            >
              <Text style={styles.primaryButtonText}>
                Fermer le document
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    marginBottom: 18,
    padding: 13,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  title: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
  },

  description: {
    fontSize: 12,
    color: "#64748B",
    lineHeight: 18,
    marginTop: 7,
    marginBottom: 14,
  },

  documentRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 14,
  },

  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },

  checkboxActive: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },

  documentBody: {
    flex: 1,
  },

  documentText: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 18,
  },

  documentFooter: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 5,
  },

  readButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  readText: {
    color: "#2563EB",
    fontSize: 11,
    fontWeight: "700",
  },

  version: {
    fontSize: 11,
    color: "#94A3B8",
  },

  counter: {
    textAlign: "right",
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
  },

  loadingBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 15,
  },

  loadingText: {
    fontSize: 12,
    color: "#64748B",
  },

  errorBox: {
    padding: 12,
    backgroundColor: "#FEF2F2",
    borderRadius: 12,
  },

  errorText: {
    color: "#B91C1C",
    fontSize: 12,
    lineHeight: 18,
  },

  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },

  retryText: {
    color: "#2563EB",
    fontWeight: "700",
    fontSize: 12,
  },

  modal: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    gap: 12,
  },

  modalTitleBox: {
    flex: 1,
    gap: 5,
  },

  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0F172A",
  },

  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  modalContent: {
    padding: 20,
    paddingBottom: 35,
  },

  modalFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },

  primaryButton: {
    backgroundColor: "#2563EB",
    paddingVertical: 15,
    borderRadius: 15,
    alignItems: "center",
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
});
