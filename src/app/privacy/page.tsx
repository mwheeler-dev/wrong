import type { Metadata } from "next";
import { LegalLayout } from "@/components/LegalLayout";
import {
  LegalSection,
  LegalList,
} from "@/components/LegalSection";
import { CONTACT_EMAIL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy Policy — Wrong.",
  description: "What we collect, why, and what you can do about it.",
};

export default function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      description="We try to collect as little as possible. Here's what we actually keep, and why."
    >
      <LegalSection title="What we collect" id="collected">
        <p>
          We collect the information you provide directly and a small amount of
          technical information needed to operate the Service. We do not buy or
          sell personal data.
        </p>
      </LegalSection>

      <LegalSection title="Account data" id="account-data">
        <p>
          When you sign up, we store your <strong>name</strong>, your{" "}
          <strong>email address</strong>, and a{" "}
          <strong>one-way hashed password</strong>. Your password is never
          stored in plain text and cannot be recovered from the hash. We also
          store the date your account was created.
        </p>
      </LegalSection>

      <LegalSection title="Predictions and reasoning" id="predictions">
        <p>
          We store the predictions you submit (your YES/NO answer and
          confidence) and historical private notes you previously saved at the end
          of a daily round. These are tied to your account so we can show you
          your history, compute your stats, and aggregate crowd statistics on
          each question.
        </p>
      </LegalSection>

      <LegalSection title="Friends, teams, and competition" id="social">
        <p>We store friend requests, blocks, invitations, team rosters, challenges, series, in-app notifications, earned distinctions, and notification preferences. Public competition uses your username and aggregate scores. Accepted friends see your call only after making their own on the same question. Teammates see shared calls only after making their own. Aggregate thinking and activity sharing require your opt-in; private teasing is also opt-in. Written reflections, private names, and email addresses are never included in social cards or social comparisons. Invitations use expiring, revocable links. Deleting your account removes your social records and teams you own.</p>
      </LegalSection>
      <LegalSection title="Optional device notifications" id="push">
        <p>When you enable device notifications in a supported app version, we store its notification registration token, your account and session association, your notification preferences, and delivery status. We use Firebase Cloud Messaging to send the competitive updates you choose. Firebase processes the registration token and notification content to deliver those updates. Private account names, email addresses, passwords, and written notes are not included in notification content.</p>
        <p>You can turn off push updates or individual categories from Inbox → Notification preferences, and control permission in device settings. Signing out revokes the session used for delivery. Deleting your account removes its registered device tokens and delivery records. Pending push deliveries expire after one day; historical in-app notifications remain with your account until deletion.</p>
      </LegalSection>
      <LegalSection title="Analytics and cookies" id="analytics">
        <p>
          We use a single <strong>httpOnly cookie</strong> to keep you signed
          in. We do not use third-party advertising trackers. We may use basic,
          privacy-respecting analytics (such as aggregated page-view counts) to
          understand how the Service is used. Those analytics do not identify
          individual users.
        </p>
      </LegalSection>

      <LegalSection title="How we use your data" id="use">
        <p>We use your data to:</p>
        <LegalList
          items={[
            "operate your account and keep you signed in",
            "show you your predictions, history, and stats",
            "show crowd statistics after you've answered a question",
            "send transactional emails (e.g., account-related notices)",
            "investigate abuse and enforce our Terms and Community Guidelines",
          ]}
        />
        <p>
          <strong>We do not sell your data.</strong>
        </p>
      </LegalSection>

      <LegalSection title="Third-party services" id="third-parties">
        <p>
          We rely on a small number of infrastructure providers to operate the
          Service — primarily a hosting provider and a managed database. These
          providers process data on our behalf under their own privacy and
          security terms. We pick providers that meet reasonable industry
          standards.
        </p>
      </LegalSection>

      <LegalSection title="Data retention" id="retention">
        <p>
          We retain your account data and predictions for as long as your
          account is active. Deletion is <strong>immediate</strong> when you
          use the in-app <strong>Delete account</strong> flow — the account
          row and every cascading record (predictions, reasoning tags,
          reflections, journal entries) are removed in a single database
          transaction. Email-based deletion requests are completed within a
          reasonable timeframe, typically a few business days after
          ownership verification.
        </p>
        <p>
          We may retain short-term server logs for security and
          abuse-prevention purposes as required by our infrastructure
          providers. These logs are not organized around user identity and
          are rotated out under those providers&rsquo; retention policies.
        </p>
      </LegalSection>

      <LegalSection title="Deletion and access requests" id="deletion">
        <p>
          You can delete your account from inside the app at any time.
          Go to{" "}
          <a href="/dashboard/account" className="underline">
            You → Account
          </a>{" "}
          and use the <strong>Delete account</strong> button under
          Danger zone. Deletion is immediate.
        </p>
        <p>
          If you can&rsquo;t sign in, request deletion by emailing{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
            {CONTACT_EMAIL}
          </a>{" "}
          from the address associated with your Wrong. account (so we can
          verify ownership). The public{" "}
          <a href="/delete-account" className="underline">
            /delete-account
          </a>{" "}
          page describes both paths and exactly what is removed.
        </p>
        <p>
          For a copy of your data, email us at{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
            {CONTACT_EMAIL}
          </a>
          . We respond within a reasonable timeframe.
        </p>
      </LegalSection>

      <LegalSection title="Changes to this policy" id="changes">
        <p>
          We may update this Privacy Policy from time to time. If we make
          material changes, we&apos;ll update the &ldquo;last updated&rdquo;
          date at the top of this page and, where reasonable, notify you in the
          app.
        </p>
      </LegalSection>

      <LegalSection title="Contact" id="contact">
        <p>
          Privacy questions, deletion requests, or data access requests? Reach
          us at{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
