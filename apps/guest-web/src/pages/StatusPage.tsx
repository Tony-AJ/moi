import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ApiError, api, apiUrl, type EntryView } from '../lib/api';
import { Banner, Card, EventHeader, Spinner, StatusBadge, Steps, SummaryRow } from '../components/ui';

export function StatusPage() {
  const { token = '' } = useParams();

  const [entry, setEntry] = useState<EntryView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [utr, setUtr] = useState('');
  const [refError, setRefError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [paymentOpened, setPaymentOpened] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrFailed, setQrFailed] = useState(false);

  async function copyUpiId(vpa: string) {
    try {
      await navigator.clipboard.writeText(vpa);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  /**
   * Saves the QR to the phone so a guest paying on this same phone can scan
   * it from the gallery inside their UPI app. Fetched as a blob because the
   * download attribute is ignored for a cross-origin link.
   */
  async function downloadQr(path: string, entryCode: string) {
    try {
      const response = await fetch(apiUrl(path));
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = href;
      link.download = 'upi-qr-' + entryCode + (blob.type === 'image/jpeg' ? '.jpg' : blob.type === 'image/webp' ? '.webp' : '.png');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch {
      window.open(apiUrl(path), '_blank', 'noopener');
    }
  }

  const load = useCallback(async () => {
    try {
      setEntry(await api.getStatus(token));
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.message : 'Could not load your entry');
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitReference(formEvent: React.FormEvent) {
    formEvent.preventDefault();
    setRefError(null);

    const cleaned = utr.trim();
    if (cleaned.replace(/[^A-Za-z0-9]/g, '').length < 6) {
      setRefError('Enter the UPI reference / UTR number from your payment app');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await api.submitReference(token, cleaned);
      setEntry(updated);
      setUtr('');
      setJustSubmitted(true);
    } catch (error) {
      setRefError(error instanceof ApiError ? error.message : 'Could not save the reference');
    } finally {
      setSubmitting(false);
    }
  }

  if (loadError) {
    return (
      <main className="shell">
        <Banner tone="err">{loadError}</Banner>
      </main>
    );
  }

  if (!entry) {
    return (
      <main className="shell">
        <Spinner />
      </main>
    );
  }

  const hasClaim = Boolean(entry.claims?.length);
  const isUpi = entry.paymentMethod === 'UPI';
  const step = entry.paymentStatus === 'VERIFIED' ? 3 : hasClaim || !isUpi ? 3 : 2;

  return (
    <main className="shell">
      <EventHeader
        name={entry.event.name}
        hostName={entry.event.hostName}
        eventDate={entry.event.eventDate}
        venue={entry.event.venue}
      />

      <Steps current={step} />

      {entry.deduplicated ? (
        <Banner tone="info">
          This entry was already saved, so we kept the original instead of creating a duplicate.
        </Banner>
      ) : null}

      {entry.possibleDuplicate ? (
        <Banner tone="warn">
          A very similar entry was recorded minutes ago. If you submitted twice by mistake, tell the
          organizer and they will remove the extra one.
        </Banner>
      ) : null}

      <Card title="Your entry">
        <p className="amount-big">{entry.amountDisplay}</p>
        <p className="center">
          <span className="code-pill">{entry.entryCode}</span>
        </p>
        <div style={{ marginTop: 14 }}>
          <SummaryRow label="Name" value={entry.guestName} />
          {entry.guestAddress ? <SummaryRow label="Place" value={entry.guestAddress} /> : null}
          <SummaryRow label="Method" value={isUpi ? 'UPI' : 'Cash'} />
          <SummaryRow label="Status" value={<StatusBadge status={entry.paymentStatus} />} />
          {entry.verifiedAt ? (
            <SummaryRow
              label="Verified on"
              value={new Date(entry.verifiedAt).toLocaleString('en-IN')}
            />
          ) : null}
        </div>
      </Card>

      {entry.paymentStatus === 'VERIFIED' ? (
        <Banner tone="ok">{entry.statusMessage}</Banner>
      ) : (
        <Banner tone="warn">{entry.statusMessage}</Banner>
      )}

      {isUpi && entry.upi && entry.paymentStatus !== 'VERIFIED' ? (
        <Card title="Step 1 — Pay by UPI">
          <SummaryRow label="Pay to" value={entry.upi.payeeName} />
          <SummaryRow
            label="UPI ID"
            value={
              <span>
                {entry.upi.payeeVpa}{' '}
                <button
                  type="button"
                  className="btn secondary"
                  style={{ padding: '2px 10px', fontSize: 13, width: 'auto', margin: 0 }}
                  onClick={() => void copyUpiId(entry.upi!.payeeVpa)}
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </span>
            }
          />
          <SummaryRow label="Amount" value={'₹' + entry.upi.amountRupees} />
          <SummaryRow label="Note" value={entry.upi.transactionNote} />

          {entry.upi.qrImagePath && !qrFailed ? (
            <div style={{ marginTop: 16, textAlign: 'center' }}>
              <p style={{ fontWeight: 600, margin: '0 0 8px' }}>Option 1 — Scan the QR code</p>
              <img
                src={apiUrl(entry.upi.qrImagePath)}
                alt={'UPI QR code for ' + entry.upi.payeeName}
                onError={() => setQrFailed(true)}
                style={{
                  width: 240,
                  maxWidth: '100%',
                  height: 'auto',
                  background: '#fff',
                  padding: 8,
                  borderRadius: 8,
                  border: '1px solid #e5e5e5',
                }}
              />
              <div>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => {
                    setPaymentOpened(true);
                    void downloadQr(entry.upi!.qrImagePath!, entry.entryCode);
                  }}
                >
                  Save QR to phone
                </button>
              </div>
              <p className="hint" style={{ textAlign: 'left' }}>
                Scan it with GPay, PhonePe, Paytm or any UPI app, enter{' '}
                <strong>{'₹' + entry.upi.amountRupees}</strong> and add the note{' '}
                <strong>{entry.upi.transactionNote}</strong>. Paying from this same phone? Tap
                &ldquo;Save QR to phone&rdquo;, then in your UPI app tap Scan and pick the image
                from your gallery.
              </p>
            </div>
          ) : null}

          {entry.upi.qrImagePath && !qrFailed ? (
            <p style={{ fontWeight: 600, margin: '16px 0 0' }}>Option 2 — Pay with a direct link</p>
          ) : null}
          <div style={{ marginTop: 14 }}>
            <a
              className="btn"
              href={entry.upi.upiLink}
              onClick={() => setPaymentOpened(true)}
              rel="noreferrer"
            >
              Open UPI app &amp; pay {'₹' + entry.upi.amountRupees}
            </a>
            <a
              className="btn secondary"
              href={entry.upi.appLinks.gpay}
              onClick={() => setPaymentOpened(true)}
              rel="noreferrer"
            >
              Pay with Google Pay
            </a>
            <a
              className="btn secondary"
              href={entry.upi.appLinks.phonepe}
              onClick={() => setPaymentOpened(true)}
              rel="noreferrer"
            >
              Pay with PhonePe
            </a>
          </div>

          <p className="hint" style={{ marginTop: 12 }}>
            {entry.upi.disclaimer}
          </p>
          <p className="hint">
            {entry.upi.qrImagePath && !qrFailed
              ? 'If a link says the payment cannot be completed, use the QR code above instead, or send the amount to the UPI ID manually. On a laptop the links will not open anything: scan the QR with your phone.'
              : 'If a link says the payment cannot be completed, open your UPI app and send the amount to the UPI ID above manually, with the note shown.'}
          </p>
        </Card>
      ) : null}

      {isUpi && entry.paymentStatus !== 'VERIFIED' ? (
        <Card title="Step 2 — Submit your UPI reference">
          {paymentOpened && !hasClaim ? (
            <Banner tone="info">
              Finished paying? Copy the UPI reference / UTR number from your payment app and paste
              it below.
            </Banner>
          ) : null}

          {justSubmitted ? (
            <Banner tone="ok">
              Reference saved. The organizer will match it against the bank statement.
            </Banner>
          ) : null}

          <form onSubmit={submitReference} noValidate>
            <div className="field">
              <label htmlFor="utr">UPI reference / UTR</label>
              <input
                id="utr"
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                placeholder="e.g. 412345678901"
                inputMode="numeric"
                maxLength={40}
              />
              {refError ? <p className="error">{refError}</p> : null}
              <p className="hint">
                It is the 12 digit UTR / reference number shown on the payment receipt in your UPI
                app. Submitting it is not itself proof of payment — it only helps the organizer find
                your credit in the bank statement.
              </p>
            </div>
            <button className="btn" type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : hasClaim ? 'Submit a corrected reference' : 'Submit reference'}
            </button>
          </form>

          {entry.claims?.length ? (
            <div style={{ marginTop: 16 }}>
              <p className="muted">References you submitted</p>
              {entry.claims.map((claim) => (
                <SummaryRow
                  key={claim.utr}
                  label={claim.utr}
                  value={new Date(claim.submittedAt).toLocaleString('en-IN')}
                />
              ))}
            </div>
          ) : null}
        </Card>
      ) : null}

      {!isUpi ? (
        <Card title="Cash contribution">
          <p className="muted">
            Hand the cash to the organizer and show them this entry code. They will confirm it in
            the register.
          </p>
        </Card>
      ) : null}

      <button className="btn ghost" type="button" onClick={() => void load()}>
        Refresh status
      </button>

      <p className="footer-note">
        Save this page link to check your status later. Entry code {entry.entryCode}.
      </p>
    </main>
  );
}
