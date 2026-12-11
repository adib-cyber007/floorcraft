import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CLI = ROOT / "tools" / "craft-anything" / "craft-anything-0.7.0-windows-x64-portable" / "craft-anything-cli.exe"
PROJECT = ROOT / "study" / "investigation.cany"


class McpClient:
    def __init__(self, project_dir: Path = PROJECT, clean_room: bool = True, allow_run: bool = True):
        args = [str(CLI)]
        if clean_room:
            args.append("--clean-room")
        if allow_run:
            args.append("--allow-run")
        args.extend(["--project", str(project_dir), "mcp", "--all-tools"])
        self.proc = subprocess.Popen(
            args,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            bufsize=1,
        )
        self._id = 0

    def _send(self, msg: dict):
        line = json.dumps(msg)
        assert self.proc.stdin is not None
        self.proc.stdin.write(line + "\n")
        self.proc.stdin.flush()

    def _recv(self) -> dict:
        assert self.proc.stdout is not None
        while True:
            line = self.proc.stdout.readline()
            if not line:
                err = self.proc.stderr.read() if self.proc.stderr else ""
                raise RuntimeError(f"MCP server closed stdout unexpectedly. stderr:\n{err}")
            line = line.strip()
            if not line:
                continue
            return json.loads(line)

    def request(self, method: str, params: dict | None = None) -> dict:
        self._id += 1
        req_id = self._id
        payload = {"jsonrpc": "2.0", "id": req_id, "method": method}
        if params is not None:
            payload["params"] = params
        self._send(payload)
        while True:
            resp = self._recv()
            if resp.get("id") == req_id:
                return resp

    def notify(self, method: str, params: dict | None = None):
        payload = {"jsonrpc": "2.0", "method": method}
        if params is not None:
            payload["params"] = params
        self._send(payload)

    def initialize(self) -> dict:
        resp = self.request(
            "initialize",
            {
                "protocolVersion": "2025-06-18",
                "capabilities": {},
                "clientInfo": {"name": "floorplanner-study-driver", "version": "0.1.0"},
            },
        )
        self.notify("notifications/initialized")
        return resp

    def call_tool(self, name: str, arguments: dict) -> dict:
        resp = self.request("tools/call", {"name": name, "arguments": arguments})
        if "error" in resp:
            return {"rpc_error": resp["error"]}
        result = resp.get("result", {})
        content = result.get("content", [])
        parsed = []
        for item in content:
            if item.get("type") == "text":
                text = item.get("text", "")
                try:
                    parsed.append(json.loads(text))
                except json.JSONDecodeError:
                    parsed.append(text)
            else:
                parsed.append(item)
        return {"isError": result.get("isError", False), "content": parsed}

    def close(self):
        if self.proc.stdin:
            try:
                self.proc.stdin.close()
            except Exception:
                pass
        try:
            self.proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            self.proc.terminate()


def main():
    if len(sys.argv) < 2:
        print("Usage: python tools/study_mcp.py <batch.json>")
        sys.exit(2)
    batch_path = Path(sys.argv[1])
    steps = json.loads(batch_path.read_text(encoding="utf-8"))
    PROJECT.parent.mkdir(parents=True, exist_ok=True)
    client = McpClient()
    try:
        init = client.initialize()
        print("INIT:", json.dumps(init.get("result", {}).get("serverInfo", {})))
        results = []
        for i, step in enumerate(steps):
            tool = step["tool"]
            args = step.get("args", {})
            print(f"\n[{i+1}/{len(steps)}] Calling {tool}...", flush=True)
            res = client.call_tool(tool, args)
            summary = {
                "step": i + 1,
                "tool": tool,
                "isError": res.get("isError", False),
                "rpc_error": res.get("rpc_error"),
                "content": res.get("content"),
            }
            results.append(summary)
            preview = json.dumps(summary, ensure_ascii=False)
            if len(preview) > 1200:
                preview = preview[:1200] + "... (truncated)"
            print(preview, flush=True)
        out_path = batch_path.with_suffix(".out.json")
        out_path.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"\nSaved full output to {out_path}")
    finally:
        client.close()


if __name__ == "__main__":
    main()
