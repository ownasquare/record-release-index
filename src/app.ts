import { scanZipBytes } from "./core/archive.ts";
import { manifestToCsv, manifestToJson } from "./core/exports.ts";
import { buildManifest, type ReleaseManifest } from "./core/manifest.ts";

const MAX_ARCHIVE_BYTES = 25 * 1024 * 1024;

const observationLabels: Record<string, string> = {
  empty_file: "Empty file",
  crc_mismatch: "Content check differs from the ZIP index",
  locked_entry: "Locked entry — content was not read",
  unsupported_compression: "Unsupported compression — content was not read",
  extension_mismatch: "File extension differs from the detected content",
  path_needs_review: "Path contains a control or risky path marker",
  filename_decode_replacement: "Filename contains a decoding replacement",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KiB", "MiB", "GiB"];
  let value = bytes / 1024;
  let unit = units[0];
  for (let index = 1; index < units.length && value >= 1024; index += 1) {
    value /= 1024;
    unit = units[index];
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${unit}`;
}

function createTextElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function downloadText(filename: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function baseName(filename: string): string {
  const withoutExtension = filename.replace(/\.zip$/i, "");
  return withoutExtension.trim() || "record-release";
}

function friendlyArchiveError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  const knownMessages: Record<string, string> = {
    "This ZIP uses a size format that is not supported.":
      "This ZIP format is not supported; choose another ZIP and try again.",
    "This ZIP spans multiple files and cannot be reviewed here.":
      "This ZIP spans multiple files; choose one complete ZIP and try again.",
    "Choose a ZIP no larger than 25 MiB.":
      "Choose a ZIP that is 25 MiB or smaller and try again.",
    "Choose a ZIP with 2,000 entries or fewer.":
      "Choose a ZIP with 2,000 entries or fewer and try again.",
    "Choose a ZIP whose entries are each 24 MiB or smaller.":
      "Choose a ZIP whose files are each 24 MiB or smaller and try again.",
    "Choose a ZIP that expands to 48 MiB or less.":
      "Choose a ZIP that expands to 48 MiB or less and try again.",
    "This ZIP expands too much to review safely.":
      "This ZIP expands too much to check safely; choose another ZIP and try again.",
  };
  return (
    knownMessages[message] ??
    "This ZIP could not be read; choose another ZIP and try again."
  );
}

function requireElement<T extends Element>(element: T | null): T {
  if (!element) throw new Error("The app could not start.");
  return element;
}

export function initApp(root: HTMLElement): void {
  root.innerHTML = `
    <div class="page-shell">
      <header class="hero">
        <p class="eyebrow">Local public-records utility</p>
        <h1>Know exactly what is in the release ZIP.</h1>
        <p class="lede">
          Create a file-by-file inventory, find byte-identical copies, and count the unique files
          to review. Processing stays in this browser.
        </p>
      </header>

      <section class="task-surface" aria-labelledby="picker-title">
        <label class="drop-zone" id="drop-zone" for="zip-input">
          <input
            id="zip-input"
            name="zip-input"
            type="file"
            accept=".zip,application/zip"
            aria-label="Choose a records ZIP"
          />
          <span class="file-mark" aria-hidden="true">ZIP</span>
          <span class="drop-copy">
            <strong id="picker-title">Choose a records ZIP</strong>
            <span>Select a file or drop it here. The inventory starts automatically.</span>
          </span>
          <span class="local-badge">Local only</span>
        </label>

        <div class="status-panel" id="status-panel" role="status" aria-live="polite">
          <span class="status-dot" aria-hidden="true"></span>
          <span id="status-message">Ready for one ZIP. Nothing is uploaded.</span>
        </div>

        <div class="progress-track" id="progress-track" hidden>
          <span id="progress-bar"></span>
        </div>
      </section>

      <section class="results" id="results" aria-labelledby="results-title" hidden>
        <div class="result-heading">
          <div>
            <p class="eyebrow">Local inventory</p>
            <h2 id="results-title">Inventory ready</h2>
            <p id="source-summary" class="result-subtitle"></p>
          </div>
          <div class="download-actions" aria-label="Download manifest">
            <button class="quiet-action" id="download-csv" type="button">Download CSV</button>
            <button class="quiet-action" id="download-json" type="button">Download JSON</button>
          </div>
        </div>

        <div class="summary-grid" id="summary-grid"></div>

        <div class="boundary-note">
          <strong>Review aid, not an approval.</strong>
          <span>
            This inventory reports observable file facts. It does not decide completeness,
            responsiveness, redaction, authenticity, eligibility, or legal sufficiency.
          </span>
        </div>

        <section class="result-section" id="duplicate-section" aria-labelledby="duplicate-title">
          <div class="section-heading">
            <h3 id="duplicate-title">Exact duplicate groups</h3>
            <p>Files are grouped by hash and length, then matched byte for byte.</p>
          </div>
          <div id="duplicate-groups"></div>
        </section>

        <section class="result-section" aria-labelledby="inventory-title">
          <div class="section-heading">
            <h3 id="inventory-title">File inventory</h3>
            <p>Every file remains listed, including duplicates and entries whose content was not read.</p>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">File</th>
                  <th scope="col">Size</th>
                  <th scope="col">Review unit</th>
                  <th scope="col">Observation</th>
                </tr>
              </thead>
              <tbody id="inventory-body"></tbody>
            </table>
          </div>
        </section>
      </section>

      <footer>
        <p>No upload, account, or official determination. Keep your source ZIP as the record copy.</p>
      </footer>
    </div>
  `;

  const input = requireElement(
    root.querySelector<HTMLInputElement>("#zip-input"),
  );
  const dropZone = requireElement(
    root.querySelector<HTMLElement>("#drop-zone"),
  );
  const statusPanel = requireElement(
    root.querySelector<HTMLElement>("#status-panel"),
  );
  const statusMessage = requireElement(
    root.querySelector<HTMLElement>("#status-message"),
  );
  const progressTrack = requireElement(
    root.querySelector<HTMLElement>("#progress-track"),
  );
  const progressBar = requireElement(
    root.querySelector<HTMLElement>("#progress-bar"),
  );
  const results = requireElement(root.querySelector<HTMLElement>("#results"));
  const sourceSummary = requireElement(
    root.querySelector<HTMLElement>("#source-summary"),
  );
  const summaryGrid = requireElement(
    root.querySelector<HTMLElement>("#summary-grid"),
  );
  const duplicateSection = requireElement(
    root.querySelector<HTMLElement>("#duplicate-section"),
  );
  const duplicateGroups = requireElement(
    root.querySelector<HTMLElement>("#duplicate-groups"),
  );
  const inventoryBody = requireElement(
    root.querySelector<HTMLTableSectionElement>("#inventory-body"),
  );
  const csvButton = requireElement(
    root.querySelector<HTMLButtonElement>("#download-csv"),
  );
  const jsonButton = requireElement(
    root.querySelector<HTMLButtonElement>("#download-json"),
  );

  let currentManifest: ReleaseManifest | null = null;
  let currentFilename = "";
  let runToken = 0;

  function renderStatus(
    message: string,
    state: "ready" | "working" | "error",
  ): void {
    statusMessage.textContent = message;
    statusPanel.dataset.state = state;
    statusPanel.setAttribute("role", state === "error" ? "alert" : "status");
  }

  function renderError(message: string): void {
    currentManifest = null;
    results.hidden = true;
    progressTrack.hidden = true;
    renderStatus(message, "error");
  }

  function renderManifest(manifest: ReleaseManifest, filename: string): void {
    currentManifest = manifest;
    currentFilename = filename;
    summaryGrid.replaceChildren();
    duplicateGroups.replaceChildren();
    inventoryBody.replaceChildren();

    sourceSummary.textContent = `${filename} · ${formatBytes(manifest.source.bytes)} · archive SHA-256 ${manifest.source.sha256.slice(0, 12)}…`;
    const cards: Array<readonly [string, string]> = [
      [`${manifest.summary.fileCount} files`, "All archive files"],
      [`${manifest.summary.uniqueReviewCount} unique`, "Review units"],
      [
        `${manifest.summary.duplicateGroupCount} exact duplicate ${manifest.summary.duplicateGroupCount === 1 ? "group" : "groups"}`,
        `${manifest.summary.duplicateCopyCount} duplicate copies`,
      ],
      [
        `${manifest.summary.reviewObservationCount} ${manifest.summary.reviewObservationCount === 1 ? "observation" : "observations"}`,
        "File facts to review",
      ],
    ];
    for (const [value, label] of cards) {
      const card = document.createElement("article");
      card.className = "summary-card";
      card.append(
        createTextElement("strong", "", value),
        createTextElement("span", "", label),
      );
      summaryGrid.append(card);
    }

    if (manifest.duplicateGroups.length === 0) {
      duplicateGroups.append(
        createTextElement(
          "p",
          "empty-result",
          "No byte-identical readable files were found.",
        ),
      );
    } else {
      for (const group of manifest.duplicateGroups) {
        const article = document.createElement("article");
        article.className = "duplicate-card";
        const heading = createTextElement(
          "h4",
          "",
          `${group.id} · ${group.members.length} files · ${formatBytes(group.sizeBytes)} each`,
        );
        const hash = createTextElement(
          "p",
          "hash-line",
          `SHA-256 ${group.sha256}`,
        );
        const list = document.createElement("ul");
        for (const member of group.members) {
          list.append(
            createTextElement(
              "li",
              "",
              `Entry ${member.entryIndex + 1} · ${member.path}`,
            ),
          );
        }
        article.append(heading, hash, list);
        duplicateGroups.append(article);
      }
    }
    duplicateSection.hidden = false;

    for (const entry of manifest.entries) {
      const row = document.createElement("tr");
      const pathCell = document.createElement("th");
      pathCell.scope = "row";
      pathCell.dataset.label = "File";
      pathCell.append(createTextElement("span", "file-path", entry.path));
      if (entry.duplicateGroup) {
        pathCell.append(
          createTextElement("span", "group-tag", entry.duplicateGroup),
        );
      }
      const sizeCell = createTextElement(
        "td",
        "number-cell",
        formatBytes(entry.sizeBytes),
      );
      sizeCell.dataset.label = "Size";
      if (entry.sizeStatus === "declared") {
        sizeCell.append(
          createTextElement("span", "metadata-tag", "Declared in ZIP"),
        );
      }
      const reviewCell = createTextElement("td", "mono-cell", entry.reviewUnit);
      reviewCell.dataset.label = "Review unit";
      const observationCell = document.createElement("td");
      observationCell.dataset.label = "Observation";
      if (entry.observations.length === 0) {
        observationCell.append(
          createTextElement("span", "clear-tag", "No observation"),
        );
      } else {
        const list = document.createElement("ul");
        list.className = "observation-list";
        for (const observation of entry.observations) {
          list.append(
            createTextElement(
              "li",
              "",
              observationLabels[observation] ??
                observation.replaceAll("_", " "),
            ),
          );
        }
        observationCell.append(list);
      }
      row.append(pathCell, sizeCell, reviewCell, observationCell);
      inventoryBody.append(row);
    }

    progressTrack.hidden = true;
    results.hidden = false;
    renderStatus(
      `Finished ${manifest.summary.fileCount} files. Choose another ZIP to replace this inventory.`,
      "ready",
    );
    results.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function processFile(file: File): Promise<void> {
    const token = ++runToken;
    if (!file.name.toLowerCase().endsWith(".zip")) {
      renderError("Choose a ZIP file and try again.");
      return;
    }
    if (file.size > MAX_ARCHIVE_BYTES) {
      renderError("Choose a ZIP that is 25 MiB or smaller and try again.");
      return;
    }

    currentManifest = null;
    results.hidden = true;
    progressTrack.hidden = false;
    progressBar.style.width = "4%";
    renderStatus(`Reading ${file.name} locally…`, "working");

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const scan = await scanZipBytes(bytes, (processed, total, path) => {
        if (token !== runToken) return;
        const fraction = total === 0 ? 1 : processed / total;
        progressBar.style.width = `${Math.max(4, Math.round(fraction * 100))}%`;
        renderStatus(
          path
            ? `Checking ${path} · ${processed} of ${total}`
            : `Checking ${processed} of ${total} files…`,
          "working",
        );
      });
      if (token !== runToken) return;
      const manifest = buildManifest(scan, file.name, new Date().toISOString());
      renderManifest(manifest, file.name);
    } catch (error) {
      if (token !== runToken) return;
      renderError(friendlyArchiveError(error));
    }
  }

  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (file) void processFile(file);
    input.value = "";
  });

  for (const eventName of ["dragenter", "dragover"]) {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.dataset.dragging = "true";
    });
  }
  for (const eventName of ["dragleave", "drop"]) {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      delete dropZone.dataset.dragging;
    });
  }
  dropZone.addEventListener("drop", (event) => {
    const file = event.dataTransfer?.files[0];
    if (file) void processFile(file);
  });

  csvButton.addEventListener("click", () => {
    if (currentManifest) {
      downloadText(
        `${baseName(currentFilename)}-record-release-index.csv`,
        manifestToCsv(currentManifest),
        "text/csv;charset=utf-8",
      );
    }
  });
  jsonButton.addEventListener("click", () => {
    if (currentManifest) {
      downloadText(
        `${baseName(currentFilename)}-record-release-index.json`,
        manifestToJson(currentManifest),
        "application/json;charset=utf-8",
      );
    }
  });
}
