import { useState } from 'react';
import { ArrowLeftRight, Eye, EyeOff, Save } from 'lucide-react';
import { Topbar } from '../components/layout/Topbar';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { ServerCard } from '../components/server/ServerCard';
import { useServerStore } from '../store/serverStore';
import { useSettingsStore } from '../store/settingsStore';
import type { ServerConfig, ServerRole } from '../types/server';

/** Editable form state of one server card (all inputs kept as raw strings). */
interface ServerDraft {
  baseUrl: string;
  tenantId: string;
  token: string;
}

function toDraft(config: ServerConfig): ServerDraft {
  return {
    baseUrl: config.baseUrl,
    tenantId: config.tenantId ?? '',
    token: config.auth?.token ?? '',
  };
}

function fromDraft(draft: ServerDraft): Partial<ServerConfig> {
  return {
    baseUrl: draft.baseUrl.trim(),
    tenantId: draft.tenantId.trim() || undefined,
    auth: draft.token.trim() ? { token: draft.token.trim() } : undefined,
  };
}

function isDraftEmpty(draft: ServerDraft): boolean {
  return !draft.baseUrl.trim() && !draft.tenantId.trim() && !draft.token.trim();
}

interface ServerFormProps {
  title: string;
  draft: ServerDraft;
  onChange: (patch: Partial<ServerDraft>) => void;
  onSave: () => void;
}

function ServerForm({ title, draft, onChange, onSave }: ServerFormProps) {
  const [showToken, setShowToken] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    onSave();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>{title}</div>
        <Button
          variant={saved ? 'success' : 'primary'}
          size="sm"
          icon={<Save size={13} />}
          onClick={handleSave}
        >
          {saved ? 'Saved!' : 'Save'}
        </Button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Input
          label="Server Base URL"
          placeholder="https://fhir-server.example.com/fhir"
          value={draft.baseUrl}
          onChange={(e) => onChange({ baseUrl: e.target.value })}
          mono
          hint="The FHIR base URL including path (e.g., /fhir)"
        />

        <div className="input-group">
          <label className="input-label">
            Bearer Token (optional)
          </label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              className="input input-mono"
              type={showToken ? 'text' : 'password'}
              placeholder="Leave empty for no authorization"
              value={draft.token}
              onChange={(e) => onChange({ token: e.target.value })}
              style={{ flex: 1 }}
            />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowToken((v) => !v)}
              title={showToken ? 'Hide token' : 'Show token'}
            >
              {showToken ? <EyeOff size={13} /> : <Eye size={13} />}
            </Button>
          </div>
          <span style={{ fontSize: 11, color: 'var(--color-text-subtle)' }}>
            If provided, sent as <code>Authorization: Bearer &lt;token&gt;</code>
          </span>
        </div>

        <Input
          label="Tenant ID (optional)"
          placeholder="Leave empty to omit X-Tenant-Id header"
          value={draft.tenantId}
          onChange={(e) => onChange({ tenantId: e.target.value })}
          mono
          hint="If provided, sent as X-Tenant-Id header on every request"
        />
      </div>
    </Card>
  );
}

function BundleSettingsForm() {
  const { maxBundleResourceCount, maxBundleRequestSizeMb, setMaxBundleResourceCount, setMaxBundleRequestSizeMb } = useSettingsStore();
  const [count, setCount] = useState(maxBundleResourceCount);
  const [size, setSize] = useState(maxBundleRequestSizeMb);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setMaxBundleResourceCount(Number(count));
    setMaxBundleRequestSizeMb(Number(size));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>Transaction Bundle Settings</div>
        <Button
          variant={saved ? 'success' : 'primary'}
          size="sm"
          icon={<Save size={13} />}
          onClick={handleSave}
        >
          {saved ? 'Saved!' : 'Save'}
        </Button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Input
          label="Maximum Resources per Transaction Bundle"
          type="number"
          min={1}
          max={10000}
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          hint="Default is 100. Lower values prevent server gateway timeouts."
        />

        <Input
          label="Maximum Transaction Bundle Request Size (MB)"
          type="number"
          step="0.1"
          min={0.1}
          max={100}
          value={size}
          onChange={(e) => setSize(Number(e.target.value))}
          hint="Default is 3 MB. Lower values prevent HTTP 413 (Payload Too Large) errors."
        />
      </div>
    </Card>
  );
}

export function Settings() {
  const { source, target, setSource, setTarget, resetSourceStatus, resetTargetStatus } = useServerStore();

  // Drafts live here so both cards can exchange their whole content in one go.
  // Seeded once from the persisted store, which is only written from this page.
  const [drafts, setDrafts] = useState<Record<ServerRole, ServerDraft>>(() => ({
    source: toDraft(source),
    target: toDraft(target),
  }));

  const updateDraft = (role: ServerRole, patch: Partial<ServerDraft>) =>
    setDrafts((d) => ({ ...d, [role]: { ...d[role], ...patch } }));

  const handleSaveSource = () => {
    setSource(fromDraft(drafts.source));
    resetSourceStatus();
  };

  const handleSaveTarget = () => {
    setTarget(fromDraft(drafts.target));
    resetTargetStatus();
  };

  /** Exchange every field (URL, token, tenant) between source and target and apply it. */
  const handleSwap = () => {
    const next: Record<ServerRole, ServerDraft> = {
      source: drafts.target,
      target: drafts.source,
    };
    setDrafts(next);
    setSource(fromDraft(next.source));
    setTarget(fromDraft(next.target));
    resetSourceStatus();
    resetTargetStatus();
  };

  const canSwap = !isDraftEmpty(drafts.source) || !isDraftEmpty(drafts.target);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 820 }}>
      <Topbar
        title="Settings"
        subtitle="Configure FHIR server connections and application preferences"
      />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
          columnGap: 12,
          rowGap: 16,
        }}
      >
        <ServerForm
          title="Source Server (Old)"
          draft={drafts.source}
          onChange={(patch) => updateDraft('source', patch)}
          onSave={handleSaveSource}
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Button
            variant="secondary"
            size="icon"
            onClick={handleSwap}
            disabled={!canSwap}
            title="Swap source and target server settings"
            aria-label="Swap source and target server settings"
          >
            <ArrowLeftRight size={14} />
          </Button>
        </div>

        <ServerForm
          title="Target Server (New)"
          draft={drafts.target}
          onChange={(patch) => updateDraft('target', patch)}
          onSave={handleSaveTarget}
        />

        <ServerCard role="source" />
        <div />
        <ServerCard role="target" />
      </div>
      
      <BundleSettingsForm />

      {/* Info */}
      <Card size="sm">
        <div className="card-title">Authentication</div>
        <div style={{ fontSize: 13, color: 'var(--color-text)', lineHeight: 1.6 }}>
          <p>
            <strong>Bearer Token:</strong> If provided, added as <code style={{ fontSize: 11, fontFamily: 'monospace', background: 'var(--color-surface-3)', padding: '1px 4px', borderRadius: 3 }}>Authorization: Bearer &lt;token&gt;</code> header to all requests.
            Leave blank for no authentication.
          </p>
          <p style={{ marginTop: 8 }}>
            <strong>Tenant ID:</strong> If provided, added as <code style={{ fontSize: 11, fontFamily: 'monospace', background: 'var(--color-surface-3)', padding: '1px 4px', borderRadius: 3 }}>X-Tenant-Id: &lt;value&gt;</code> header.
            Leave blank to omit the header.
          </p>
        </div>
      </Card>
    </div>
  );
}
