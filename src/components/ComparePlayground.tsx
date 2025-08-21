"use client";

import { useEffect, useState } from "react";
import { AVAILABLE_MODELS, DEFAULT_SELECTED_MODEL_IDS } from "@/lib/models";

type StreamState = {
  text: string;
  isLoading: boolean;
  controller?: AbortController;
  error?: string;
};

export default function ComparePlayground() {
  const [input, setInput] = useState("");
  const [selected, setSelected] = useState<string[]>(DEFAULT_SELECTED_MODEL_IDS);
  const [responses, setResponses] = useState<Record<string, StreamState>>(() => {
    const map: Record<string, StreamState> = {};
    for (const id of DEFAULT_SELECTED_MODEL_IDS) {
      map[id] = { text: "", isLoading: false };
    }
    return map;
  });
  const [best, setBest] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState<string>("");

  useEffect(() => {
    // Ensure responses state has keys for selected models
    setResponses((prev) => {
      const next: Record<string, StreamState> = { ...prev };
      for (const id of selected) {
        if (!next[id]) next[id] = { text: "", isLoading: false };
      }
      for (const key of Object.keys(next)) {
        if (!selected.includes(key)) delete next[key];
      }
      return next;
    });
  }, [selected]);

  // grid layout is responsive via Tailwind breakpoints

  function toggleSelected(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  }

  async function streamModel(modelId: string, prompt: string) {
    const controller = new AbortController();
    setResponses((prev) => ({
      ...prev,
      [modelId]: { text: "", isLoading: true, controller },
    }));
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      // Always send the API key from the input field if provided, otherwise let the server use env var
      if (apiKey) headers["x-openrouter-key"] = apiKey;
      
      console.log("Frontend Debug:", {
        apiKey: apiKey ? `${apiKey.substring(0, 10)}...` : "empty/undefined",
        headerKey: headers["x-openrouter-key"] ? "present" : "missing"
      });
      
      const res = await fetch("/api/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({ 
          model: modelId, 
          messages: [{ role: "user", content: prompt }]
        }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => "");
        throw new Error(errText || `Request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        const text = acc;
        setResponses((prev) => ({
          ...prev,
          [modelId]: { ...(prev[modelId] || { text: "", isLoading: true }), text, isLoading: true, controller },
        }));
      }
      setResponses((prev) => ({
        ...prev,
        [modelId]: { ...(prev[modelId] || { text: "" }), isLoading: false },
      }));
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      setResponses((prev) => ({
        ...prev,
        [modelId]: { text: prev[modelId]?.text || "", isLoading: false, error: errorMessage },
      }));
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setBest(null);
    // Abort any in-flight
    Object.values(responses).forEach((r) => r.controller?.abort());
    // Start fresh responses
    setResponses(() => {
      const next: Record<string, StreamState> = {};
      for (const id of selected) next[id] = { text: "", isLoading: true };
      return next;
    });
    for (const id of selected) {
      // fire and forget
      streamModel(id, input);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      // submit
      const fake = { preventDefault: () => {} } as unknown as React.FormEvent;
      onSubmit(fake);
    }
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text).catch(() => {});
  }

  return (
    <div className="relative w-full min-h-screen flex flex-col">
      {/* Full page gradient background */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-br from-blue-50/30 via-purple-50/20 to-pink-50/30 dark:from-blue-950/20 dark:via-purple-950/20 dark:to-pink-950/20" />

      {/* Header */}
      <div className="px-4 sm:px-6 pt-6 pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                     <h1 className="text-xl sm:text-2xl font-semibold tracking-tight bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">MultiMind · Compare</h1>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_MODELS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => toggleSelected(m.id)}
                  className={`rounded-full border px-3 py-1 text-xs sm:text-sm transition ${
                    selected.includes(m.id)
                      ? "border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                      : "border-gray-300 dark:border-gray-600 bg-white/60 dark:bg-gray-800/60 hover:bg-blue-50/50 dark:hover:bg-blue-900/20"
                  }`}
                >
                  {selected.includes(m.id) ? "✓ " : ""}
                  {m.label}
                </button>
              ))}
            </div>
            {/* API Key Input */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="OpenRouter API key"
                className="flex-1 rounded-full border border-gray-300 dark:border-gray-600 bg-white/60 dark:bg-gray-800/60 px-3 py-1 text-xs sm:text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Grid that fits all selected models without horizontal scroll */}
      <div className="px-4 sm:px-6 pb-40">
        <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 max-w-[1400px] mx-auto`}>
          {selected.map((id, idx) => {
            const model = AVAILABLE_MODELS.find((m) => m.id === id)!;
            const state = responses[id] || { text: "", isLoading: false };
            const isBest = best === id;
            
            // Different color schemes for each model
            const colorSchemes = [
              "border-blue-200/60 bg-gradient-to-br from-blue-50/80 via-blue-50/60 to-indigo-50/80 dark:from-blue-950/40 dark:via-blue-900/30 dark:to-indigo-950/40",
              "border-purple-200/60 bg-gradient-to-br from-purple-50/80 via-purple-50/60 to-pink-50/80 dark:from-purple-950/40 dark:via-purple-900/30 dark:to-pink-950/40",
              "border-emerald-200/60 bg-gradient-to-br from-emerald-50/80 via-emerald-50/60 to-teal-50/80 dark:from-emerald-950/40 dark:via-emerald-900/30 dark:to-teal-950/40",
              "border-orange-200/60 bg-gradient-to-br from-orange-50/80 via-orange-50/60 to-amber-50/80 dark:from-orange-950/40 dark:via-orange-900/30 dark:to-amber-950/40"
            ];
            
            return (
              <div
                key={id}
                className={`group relative rounded-2xl border-2 p-6 backdrop-blur-xl shadow-lg hover:shadow-xl transition-all duration-300 ${
                  colorSchemes[idx % colorSchemes.length]
                } ${
                  isBest ? "ring-2 ring-blue-500 ring-offset-2 shadow-2xl scale-[1.02]" : "hover:scale-[1.01]"
                }`}
              >
                {/* Model header with icon and status */}
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${
                      state.isLoading ? 'bg-blue-500 animate-pulse' : 
                      state.error ? 'bg-red-500' : 
                      state.text ? 'bg-green-500' : 'bg-gray-400'
                    }`} />
                    <div className="flex flex-col">
                      <div className="text-base font-bold text-gray-800 dark:text-gray-100">{model.label}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {state.isLoading ? 'Generating...' : 
                         state.error ? 'Error occurred' : 
                         state.text ? 'Response ready' : 'Ready'}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      className={`text-xs rounded-full px-4 py-2 font-semibold transition-all duration-200 ${
                        isBest 
                          ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg ring-2 ring-blue-300" 
                          : "bg-white/90 dark:bg-gray-800/90 text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 border border-gray-200 dark:border-gray-600 hover:shadow-md"
                      }`}
                      onClick={() => setBest(isBest ? null : id)}
                    >
                      {isBest ? "✓ Picked" : "Pick best"}
                    </button>
                    <button
                      className="text-xs rounded-full px-4 py-2 font-semibold bg-white/90 dark:bg-gray-800/90 text-gray-700 dark:text-gray-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 border border-gray-200 dark:border-gray-600 transition-all duration-200 disabled:opacity-50 hover:shadow-md"
                      onClick={() => copyToClipboard(state.text)}
                      disabled={!state.text}
                      title="Copy response"
                    >
                      Copy
                    </button>
                  </div>
                </div>

                {/* Chat content area */}
                <div className="relative max-h-[50vh] sm:max-h-[56vh] lg:max-h-[60vh] overflow-y-auto pr-1">
                  {state.text ? (
                    <div className="text-sm text-gray-700 dark:text-gray-200 whitespace-pre-wrap leading-relaxed space-y-3">
                      {state.text.split('\n').map((line, lineIdx) => (
                        <div key={lineIdx} className="leading-6">
                          {line || '\u00A0'}
                        </div>
                      ))}
                    </div>
                  ) : state.isLoading ? (
                    <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                      </div>
                      <span className="text-sm">AI is thinking...</span>
                    </div>
                  ) : (
                    <div className="text-center py-12 text-gray-400 dark:text-gray-500">
                      <div className="text-4xl mb-2">💬</div>
                      <div className="text-sm">Send a message to see AI responses here</div>
                    </div>
                  )}
                  
                  {state.error && (
                    <div className="mt-4 p-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-4 h-4 bg-red-500 rounded-full flex-shrink-0"></div>
                        <div className="text-sm font-semibold text-red-700 dark:text-red-300">Error</div>
                      </div>
                      <div className="text-sm text-red-600 dark:text-red-400">{state.error}</div>
                    </div>
                  )}
                </div>

                {/* Subtle footer accent */}
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-current/10 to-transparent rounded-b-2xl" />
              </div>
            );
          })}
        </div>
      </div>

      {/* Sticky composer */}
      <div className="fixed inset-x-0 bottom-0 px-4 sm:px-6 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-[1400px] rounded-2xl border-2 border-blue-200 dark:border-blue-800 bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl shadow-xl">
          <form onSubmit={onSubmit} className="p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <div className="text-xs text-gray-600 dark:text-gray-400">Send one prompt to all selected models</div>
              <div className="text-[10px] text-gray-500 dark:text-gray-500">Enter to send · Shift+Enter for newline</div>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Ask anything…"
                rows={1}
                className="flex-1 resize-none rounded-xl border-2 border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-gray-800/80 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-400 transition-all"
              />
              <button
                type="submit"
                className="rounded-xl px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white font-semibold shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-200 disabled:opacity-50 disabled:hover:scale-100 w-full sm:w-auto"
                disabled={!input.trim() || selected.length === 0}
                title={selected.length === 0 ? "Select at least one model" : "Send"}
              >
                Send
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}


