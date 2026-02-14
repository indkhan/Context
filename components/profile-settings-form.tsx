"use client";

import { MODELS, modelID } from "@/ai/providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ProfileSettingsResponse } from "@/lib/types/profile";
import { useTheme } from "next-themes";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

type ThemeOption = "system" | "light" | "dark";

type ProfileSettingsFormProps = {
  initialProfile: ProfileSettingsResponse;
};

export function ProfileSettingsForm({ initialProfile }: ProfileSettingsFormProps) {
  const { setTheme } = useTheme();
  const [defaultModel, setDefaultModel] = useState<modelID>(initialProfile.defaultModel);
  const [defaultTheme, setDefaultTheme] = useState<ThemeOption>(initialProfile.defaultTheme);
  const [defaultSystemPrompt, setDefaultSystemPrompt] = useState(
    initialProfile.defaultSystemPrompt ?? "",
  );
  const [apiKeyProvider, setApiKeyProvider] = useState(
    initialProfile.apiKeyProvider ?? "groq",
  );
  const [apiKey, setApiKey] = useState("");
  const [profileState, setProfileState] = useState(initialProfile);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultModel,
          defaultTheme,
          defaultSystemPrompt: defaultSystemPrompt.trim() || null,
          apiKey: apiKey.trim() || undefined,
          apiKeyProvider: apiKeyProvider.trim() || undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        if (data?.profile) {
          const partialProfile = data.profile as ProfileSettingsResponse;
          setProfileState(partialProfile);
          setTheme(partialProfile.defaultTheme);
        }
        toast.error(data?.error ?? "Failed to update profile.");
        return;
      }

      const nextProfile = data as ProfileSettingsResponse;
      setProfileState(nextProfile);
      setApiKey("");
      setTheme(nextProfile.defaultTheme);
      toast.success("Profile settings saved.");
    } catch (error) {
      console.error(error);
      toast.error("Failed to update profile.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto w-full px-4 py-8 sm:py-10">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Profile Settings</h1>
        <Link href="/chat" className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100">
          Back to Chat
        </Link>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <section className="space-y-3 rounded-lg border border-zinc-200 dark:border-zinc-800 p-4">
          <h2 className="font-medium">Chat Defaults</h2>

          <div className="space-y-2">
            <Label htmlFor="default-model">Default model</Label>
            <Select value={defaultModel} onValueChange={(value) => setDefaultModel(value as modelID)}>
              <SelectTrigger id="default-model">
                <SelectValue placeholder="Select a model" />
              </SelectTrigger>
              <SelectContent>
                {MODELS.map((model) => (
                  <SelectItem key={model} value={model}>
                    {model}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="default-theme">Theme preference</Label>
            <Select
              value={defaultTheme}
              onValueChange={(value) => setDefaultTheme(value as ThemeOption)}
            >
              <SelectTrigger id="default-theme">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="system">System</SelectItem>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="default-system-prompt">Default system prompt</Label>
            <Textarea
              id="default-system-prompt"
              placeholder="Optional instructions applied to every new chat."
              value={defaultSystemPrompt}
              onChange={(event) => setDefaultSystemPrompt(event.currentTarget.value)}
              rows={5}
            />
          </div>
        </section>

        <section className="space-y-3 rounded-lg border border-zinc-200 dark:border-zinc-800 p-4">
          <h2 className="font-medium">Provider API Key</h2>
          <p className="text-sm text-zinc-500">
            Stored key overrides server-level credentials for your account.
          </p>

          <div className="space-y-2">
            <Label htmlFor="api-key-provider">Provider</Label>
            <Input
              id="api-key-provider"
              value={apiKeyProvider}
              onChange={(event) => setApiKeyProvider(event.currentTarget.value)}
              placeholder="groq"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="api-key">API key</Label>
            <Input
              id="api-key"
              type="password"
              value={apiKey}
              onChange={(event) => setApiKey(event.currentTarget.value)}
              placeholder="Enter a new key to update"
            />
          </div>

          <div className="text-sm text-zinc-500">
            {profileState.apiKeyConfigured ? (
              <span>
                Key configured{profileState.apiKeyProvider ? ` (${profileState.apiKeyProvider})` : ""}
                {profileState.apiKeyLast4 ? ` ending in ${profileState.apiKeyLast4}` : ""}.
              </span>
            ) : (
              <span>No key configured yet.</span>
            )}
          </div>
        </section>

        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Settings"}
        </Button>
      </form>
    </div>
  );
}
