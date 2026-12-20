import { useRef, useState } from "react";
import { analyzeFile, analyzeText } from "../api";
import { DOCUMENT_TYPES, MAX_UPLOAD_MB } from "../config";
import { useLanguage } from "../i18n/useLanguage";
import { SAMPLES } from "../sampleContract";
import { FileIcon, UploadIcon } from "./Icons";

const DOCUMENT_EXTENSIONS = [".pdf", ".docx", ".txt"];
const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".tif", ".tiff", ".bmp"];


// Browsers on some systems report an empty MIME type for DOCX files,
// so validate by file extension instead. Returns a translation key, or "".
function validateFile(file, allowImages) {
  const name = file.name.toLowerCase();
  const allowed = allowImages ? [...DOCUMENT_EXTENSIONS, ...IMAGE_EXTENSIONS] : DOCUMENT_EXTENSIONS;
  if (!allowed.some((ext) => name.endsWith(ext))) {
    return "errors.unsupported_type";
  }
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    return "errors.too_large";
  }
  return "";
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Analyzer({ onResult, loading, setLoading, config, user, onSignIn }) {
  const { language, t } = useLanguage();
  const [mode, setMode] = useState("file");
  const [selectedFile, setSelectedFile] = useState(null);
  const [text, setText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [docType, setDocType] = useState("auto");
  // Stored as a translation key so it follows the selected language.
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const chooseFile = (file) => {
    if (!file) return;
    const problem = validateFile(file, config.ocr_enabled);
    setError(problem);
    setSelectedFile(problem ? null : file);
  };

  const run = async (task) => {
    setLoading(true);
    setError("");
    try {
      onResult(await task());
    } catch (err) {
      setError(err.code || "errors.generic");
    } finally {
      setLoading(false);
    }
  };

  const chosenType = docType === "auto" ? null : docType;

  const handleAnalyze = () => {
    if (mode === "file") {
      if (!selectedFile) {
        setError("errors.selectFile");
        return;
      }
      run(() => analyzeFile(selectedFile, chosenType));
    } else {
      if (text.trim().length < 30) {
        setError("errors.pasteMore");
        return;
      }
      run(() => analyzeText(text, t("analyzer.pastedTitle"), chosenType));
    }
  };

  const handleSample = () => {
    const sample = SAMPLES[language] || SAMPLES.en;
    run(() => analyzeText(sample.text, sample.title, chosenType));
  };

  const switchMode = (next) => {
    setMode(next);
    setError("");
  };

  return (
    <section className="upload-card" id="analyze">
      <h2>{t("analyzer.title")}</h2>
      <p className="subtitle">{t("analyzer.subtitle")}</p>

      <div className="tabs" role="tablist" aria-label={t("analyzer.inputType")}>
        <button
          role="tab"
          aria-selected={mode === "file"}
          className={mode === "file" ? "active" : ""}
          onClick={() => switchMode("file")}
        >
          {t("analyzer.tabFile")}
        </button>
        <button
          role="tab"
          aria-selected={mode === "text"}
          className={mode === "text" ? "active" : ""}
          onClick={() => switchMode("text")}
        >
          {t("analyzer.tabText")}
        </button>
      </div>

      {mode === "file" ? (
        <label
          className={`upload-area${dragging ? " dragging" : ""}${selectedFile ? " has-file" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            chooseFile(e.dataTransfer.files[0]);
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept={(config.ocr_enabled ? [...DOCUMENT_EXTENSIONS, ...IMAGE_EXTENSIONS] : DOCUMENT_EXTENSIONS).join(",")}
            onChange={(e) => {
              chooseFile(e.target.files[0]);
              e.target.value = "";
            }}
          />
          <div className="upload-icon">
            {selectedFile ? <FileIcon width={34} height={34} /> : <UploadIcon width={34} height={34} />}
          </div>

          {selectedFile ? (
            <>
              <h3>{selectedFile.name}</h3>
              <p>{t("analyzer.fileReady", { size: formatSize(selectedFile.size) })}</p>
            </>
          ) : (
            <>
              <h3>{t("analyzer.dropTitle")}</h3>
              <p>
                {t(config.ocr_enabled ? "analyzer.dropHintOcr" : "analyzer.dropHint", { mb: MAX_UPLOAD_MB })}
              </p>
            </>
          )}
        </label>
      ) : (
        <textarea
          className="text-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("analyzer.placeholder")}
          rows={10}
        />
      )}

      <label className="doc-type">
        <span>{t("analyzer.docType")}</span>
        <select value={docType} onChange={(e) => setDocType(e.target.value)}>
          {DOCUMENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {type === "auto" ? t("analyzer.autoDetect") : t(`docType.${type}`)}
            </option>
          ))}
        </select>
      </label>

      {error && (
        <div className="error-message" role="alert">
          {t(error, { mb: MAX_UPLOAD_MB })}
        </div>
      )}

      <button className="analyze-button" onClick={handleAnalyze} disabled={loading}>
        {loading ? (
          <>
            <span className="spinner" aria-hidden="true" /> {t("analyzer.analyzing")}
          </>
        ) : (
          t("analyzer.analyze")
        )}
      </button>

      <p className="sample-line">
        {t("analyzer.noDocument")}{" "}
        <button className="link-button" onClick={handleSample} disabled={loading}>
          {t("analyzer.trySample")}
        </button>
      </p>
      {config.accounts_enabled && !user && (
        <p className="sample-line">
          <button className="link-button" onClick={onSignIn}>
            {t("account.signIn")}
          </button>{" "}
          {t("analyzer.signInToSave")}
        </p>
      )}
    </section>
  );
}
