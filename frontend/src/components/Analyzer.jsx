import { useRef, useState } from "react";
import { analyzeFile, analyzeText } from "../api";
import { MAX_UPLOAD_MB } from "../config";
import { SAMPLE_CONTRACT, SAMPLE_TITLE } from "../sampleContract";
import { FileIcon, UploadIcon } from "./Icons";

const ALLOWED_EXTENSIONS = [".pdf", ".docx"];

// Browsers on some systems report an empty MIME type for DOCX files,
// so validate by file extension instead.
function validateFile(file) {
  const name = file.name.toLowerCase();
  if (!ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext))) {
    return "Please upload a PDF or DOCX document.";
  }
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    return `This file is too large. The limit is ${MAX_UPLOAD_MB} MB.`;
  }
  return "";
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Analyzer({ onResult, loading, setLoading }) {
  const [mode, setMode] = useState("file");
  const [selectedFile, setSelectedFile] = useState(null);
  const [text, setText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  const chooseFile = (file) => {
    if (!file) return;
    const problem = validateFile(file);
    setError(problem);
    setSelectedFile(problem ? null : file);
  };

  const run = async (task) => {
    setLoading(true);
    setError("");
    try {
      onResult(await task());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = () => {
    if (mode === "file") {
      if (!selectedFile) {
        setError("Please select a document first.");
        return;
      }
      run(() => analyzeFile(selectedFile));
    } else {
      if (text.trim().length < 30) {
        setError("Please paste at least a sentence or two of the document.");
        return;
      }
      run(() => analyzeText(text, "Pasted text"));
    }
  };

  const handleSample = () => run(() => analyzeText(SAMPLE_CONTRACT, SAMPLE_TITLE));

  const switchMode = (next) => {
    setMode(next);
    setError("");
  };

  return (
    <section className="upload-card" id="analyze">
      <h2>Analyze a Document</h2>
      <p className="subtitle">
        Upload a PDF or DOCX file, or paste the text, to begin the legal risk analysis.
      </p>

      <div className="tabs" role="tablist" aria-label="Input type">
        <button
          role="tab"
          aria-selected={mode === "file"}
          className={mode === "file" ? "active" : ""}
          onClick={() => switchMode("file")}
        >
          Upload file
        </button>
        <button
          role="tab"
          aria-selected={mode === "text"}
          className={mode === "text" ? "active" : ""}
          onClick={() => switchMode("text")}
        >
          Paste text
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
            accept=".pdf,.docx"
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
              <p>
                {formatSize(selectedFile.size)} � ready for analysis � click to choose another
              </p>
            </>
          ) : (
            <>
              <h3>Drag and drop a document, or click to browse</h3>
              <p>PDF and DOCX files up to {MAX_UPLOAD_MB} MB</p>
            </>
          )}
        </label>
      ) : (
        <textarea
          className="text-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste contract clauses or a full agreement here."
          rows={10}
        />
      )}

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      <button className="analyze-button" onClick={handleAnalyze} disabled={loading}>
        {loading ? (
          <>
            <span className="spinner" aria-hidden="true" /> Analyzing Document...
          </>
        ) : (
          "Analyze with LexGuard AI"
        )}
      </button>

      <p className="sample-line">
        No document to hand?{" "}
        <button className="link-button" onClick={handleSample} disabled={loading}>
          Try a sample contract
        </button>
      </p>
    </section>
  );
}
