export type GitHubReference = {
  kind: "repository" | "commit" | "pull" | "issue" | "workflow" | "number";
  owner: string;
  repo: string;
  url: string;
};

export function parseGitHubReference(
  input: string,
  context?: { owner: string; repo: string },
): GitHubReference | null {
  const value = input.trim();
  const qualified = /^([\w-]+)\/([\w.-]+)([@#])([\da-f]+)$/i.exec(value);
  const local = /^([@#]?)([\da-f]+)$/i.exec(value);
  let url: URL;
  try {
    if (qualified || (local && context)) {
      const owner = qualified?.[1] ?? context?.owner;
      const repo = qualified?.[2] ?? context?.repo;
      const marker = qualified?.[3] ?? local?.[1];
      const id = qualified?.[4] ?? local?.[2];
      const section = marker === "#" ? "issues" : "commit";
      url = new URL(`https://github.com/${owner}/${repo}/${section}/${id}`);
    } else {
      url = new URL(value);
    }
  } catch {
    return null;
  }
  if (url.origin !== "https://github.com" || url.username || url.password) return null;
  const [owner, repo, section, id, run, extra] = url.pathname.split("/").filter(Boolean);
  if (!owner || !repo || !/^[a-z0-9-]{1,39}$/i.test(owner) || !/^[\w.-]{1,100}$/.test(repo) || repo === "." || repo === "..") return null;
  const base = `https://github.com/${owner}/${repo}`;
  if (!section) return { kind: "repository", owner, repo, url: base };
  if (!run && section === "commit" && id && /^[a-f0-9]{7,40}$/i.test(id)) return { kind: "commit", owner, repo, url: `${base}/commit/${id}` };
  if (!run && id && /^[1-9]\d{0,9}$/.test(id)) {
    if (section === "pull") return { kind: "pull", owner, repo, url: `${base}/pull/${id}` };
    if (section === "issues") return { kind: qualified || local ? "number" : "issue", owner, repo, url: `${base}/issues/${id}` };
  }
  if (!extra && section === "actions" && id === "runs" && run && /^\d+$/.test(run)) return { kind: "workflow", owner, repo, url: `${base}/actions/runs/${run}` };
  return null;
}
