import LegalLayout from "@/components/legal/LegalLayout";
import { useSeo } from "@/lib/seo";
import { Link } from "react-router-dom";
import { useLanguage } from "@/lib/i18n";

export default function PrivacyPolicy() {
  const { t } = useLanguage();
  useSeo({
    title: "Privacy Policy: FRELUX",
    description:
      "How FRELUX handles your information when you use our website and tools. Read our privacy policy for details on data collection, usage, advertising, and your rights.",
    canonicalPath: "/privacy-policy",
    ogType: "website",
    noIndex: false,
  });

  return (
    <LegalLayout
      slug="privacy-policy"
      title={t("Privacy Policy")}
      updated="2027-01-02"
      intro={
        <p>
          This privacy policy describes how FRELUX collects, uses, and protects
          your information when you visit our website and use our tools.
        </p>
      }
      sections={[
        {
          heading: "Information we collect",
          body: (
            <p>
              The public tools (Paint Calculator, Cost Estimator, Color Gallery,
              Tile Calculator, Screeding Calculator, POP Ceiling Calculator) run
              in your browser and do not require an account. When you use the
              Smart Color Assistant, your text description or uploaded image is
              sent to our secure backend and then to a third-party AI provider
              (Google AI) to generate your recommendation. We do not store your
              uploaded images or full descriptions long-term. If you create an
              account, we store your name, email, and project data. If you
              submit the contact form, the information you provide is used
              solely to respond to your inquiry.
            </p>
          ),
        },
        {
          heading: "Signing in with Google",
          body: (
            <>
              <p>
                You can use every public calculator and estimator on FRELUX
                without an account. Creating an account is optional, and you can
                create one with an email address and password instead of Google.
              </p>
              <p>
                <strong>What we receive.</strong> When you choose Sign in with
                Google, Google shares your name, your email address and your
                profile photo with us. We request those three fields and no
                other Google scope.
              </p>
              <p>
                <strong>Why we ask for them.</strong> Your email identifies your
                account and is used for sign-in, password recovery and service
                messages such as estimate or project notifications. Your name
                and photo appear on estimates and bills of quantities you choose
                to share with a client or contractor, so they know who prepared
                the document. Saved estimates, templates and client projects are
                stored against your account so they are available on any device
                you sign in from.
              </p>
              <p>
                <strong>What we never access.</strong> Sign in with Google
                grants no access to Gmail, Google Drive, Google Calendar, Google
                Contacts, Google Photos, YouTube or any other Google product. We
                cannot read your messages or files, and we never post, send or
                change anything in your Google account on your behalf.
              </p>
              <p>
                <strong>How long we keep it.</strong> Your name, email and photo
                are kept for as long as your account exists. You can delete your
                account yourself, immediately, from My Profile, or ask us to
                without signing in on the{" "}
                <Link
                  to="/data-request?type=deletion#delete-account"
                  className="text-primary underline"
                >
                  account deletion page
                </Link>
                , which removes that profile data and your saved projects. You can also revoke FRELUX's
                access at any time from the{" "}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline"
                >
                  Google account permissions page
                </a>
                . Neither action affects estimates you already exported.
              </p>
            </>
          ),
        },
        {
          heading: "Details we ask for when you create an account",
          body: (
            <>
              <p>
                FRELUX is used to price work and, in Pro Connect, to put a
                client and a professional in touch. Three details are required
                before an account can be used, whether it was created with an
                email address or with Google.
              </p>
              <p>
                <strong>Mobile number.</strong> It is how we reach you about a
                quote, a booking or a problem with your account, and how the
                account is recovered if you lose access to your email. It is
                not published on your profile or shown to other members.
              </p>
              <p>
                <strong>Country.</strong> It decides your currency, the material
                and labour prices you are shown, and which rules apply to your
                account.
              </p>
              <p>
                <strong>Government identity document.</strong> A client account
                needs one (the 11-digit NIN in Nigeria, or a passport, driver's
                licence or voter's card elsewhere) because FRELUX arranges
                payments between people who have not met. A professional
                account can be created without one and may submit it later to
                earn the FRELUX Verified badge. The number is stored against
                your profile and is not shown publicly; only a masked form, such
                as the last four digits, is ever displayed.
              </p>
              <p>
                <strong>Signing in with Google.</strong> Google does not share a
                phone number or a country with us, so a Google account is asked
                for these on a short form immediately after signing in. The
                account cannot be used until that form is completed.
              </p>
            </>
          ),
        },
        {
          heading: "Pro Connect profile photos",
          body: (
            <>
              <p>
                A profile photo is required to register as a professional on
                Pro Connect. Use a clear photo of your face or your business
                logo. Clients choose who to contact partly by seeing who they
                are dealing with, and the photo helps them tell professionals
                apart.
              </p>
              <p>
                <strong>Where it appears.</strong> Your profile photo is public.
                It is shown on your Pro Connect profile, in directory and search
                results, in messages with clients, and in the page details that
                search engines and AI search tools read. A profile without a
                photo is not offered to search engines and is not listed in our
                sitemap.
              </p>
              <p>
                <strong>How it is stored.</strong> The photo is kept in our file
                storage in a folder only your account can upload to. Only JPG,
                PNG, WebP, AVIF and GIF images up to 10 MB are accepted. You can
                change it at any time from your Pro Connect dashboard, and it is
                removed when you delete your account. Do not upload a photo of
                someone else or one you do not have the right to use.
              </p>
            </>
          ),
        },
        {
          heading: "Deleting your account",
          body: (
            <>
              <p>
                You can delete your FRELUX account yourself, at any time and
                without asking us first. The account and the data linked to it
                are removed immediately, and the action cannot be undone.
              </p>
              <p>
                <strong>Where.</strong> My Profile has a Delete your account
                section, and the form a Google account completes after signing
                in offers the same choice, so nobody has to hand over a phone
                number, a country or an identity document in order to leave. If
                you cannot sign in, the{" "}
                <Link
                  to="/data-request?type=deletion#delete-account"
                  className="text-primary underline"
                >
                  account deletion page
                </Link>{" "}
                accepts a request without a session.
              </p>
              <p>
                Deleting the account removes your profile, your saved projects,
                estimates and templates, and your Pro Connect listing. Documents
                you already exported or shared stay with whoever holds them,
                because they are no longer in our systems.
              </p>
            </>
          ),
        },
        {
          heading: "Location data",
          body: (
            <p>
              FRELUX only accesses your device location when you explicitly tap
              "Use My Location", never automatically and never continuously.
              Location detection uses your browser's built-in geolocation
              feature, which asks for your permission first. If you deny
              permission, FRELUX will not ask again until you choose to retry,
              and all tools remain available without location. If you attach a
              location to a project, the coordinates and any address you provide
              are stored with that project and are visible only to you, they are
              never shared with other users. When available, a free geocoding
              service (OpenStreetMap) may convert your coordinates into an
              approximate address; when it is unavailable, FRELUX shows your
              coordinates without guessing an address. You can change or remove
              a project's location at any time.
            </p>
          ),
        },
        {
          heading: "How we use your information",
          body: (
            <p>
              Information you provide is used to: respond to your inquiries;
              enforce daily AI usage limits; provide and improve our tools,
              calculators, and content; send service-related notifications when
              you have an account; and analyze aggregate usage patterns to
              improve user experience. We do not sell personal information to
              third parties.
            </p>
          ),
        },
        {
          heading: "Cookies and local storage",
          body: (
            <p>
              Our website uses cookies and browser storage for several purposes:
              <br />
              <br />
              <strong>{t("Essential cookies")}</strong>, These are necessary for
              the website to function. They include storing your theme
              preference (light/dark mode) and a random anonymous identifier in
              your browser's localStorage to enforce the shared daily AI usage
              limit. This identifier is a random token, it is not linked to your
              name, email, or identity.
              <br />
              <br />
              <strong>{t("Analytics cookies")}</strong>, When Google Analytics
              or Meta Pixel is configured, these tools may set cookies to
              collect aggregate usage data such as page views, time on site, and
              event counts. These are third-party cookies controlled by their
              respective providers. We use this data only to understand how the
              tools are used and to improve them.
              <br />
              <br />
              <strong>{t("Advertising cookies")}</strong>, See the Advertising
              section below for details.
              <br />
              <br />
              You can control and delete cookies through your browser settings.
              Disabling cookies may affect some features. See our{" "}
              <Link
                to="/cookie-policy/"
                className="font-semibold text-brand-purple underline"
              >
                {t("Cookie Policy")}
              </Link>{" "}
              for more information.
            </p>
          ),
        },
        {
          heading: "Advertising and Google AdSense",
          body: (
            <p>
              This website displays advertisements through Google AdSense and
              other advertising partners. When advertising is active, Google and
              its partner companies may use cookies, device identifiers, and
              similar technologies to serve ads based on your prior visits to
              this and other websites.
              <br />
              <br />
              <strong>Google AdSense cookies:</strong> Google uses the
              DoubleClick DART cookie and other advertising cookies to serve ads
              to users based on their visit to this site and other sites on the
              Internet. Users may opt out of personalized advertising by
              visiting{" "}
              <a
                href="https://www.google.com/settings/ads"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand-purple underline"
              >
                {t("Google Ads Settings")}
              </a>
              .
              <br />
              <br />
              <strong>Third-party vendors:</strong> Third-party vendors,
              including Google, use cookies to serve ads based on a user's prior
              visits to this website or other websites. Google's use of
              advertising cookies enables it and its partners to serve ads to
              users based on their visit to this site and/or other sites on the
              Internet.
              <br />
              <br />
              <strong>Device identifiers:</strong> Google and its partners may
              use device identifiers (such as advertising ID) and other
              information from your device to serve relevant ads.
              <br />
              <br />
              <strong>Opt-out options:</strong> You can opt out of personalized
              advertising by visiting:
              <br />•{" "}
              <a
                href="https://www.google.com/settings/ads"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand-purple underline"
              >
                {t("Google Ads Settings")}
              </a>
              <br />•{" "}
              <a
                href="https://www.aboutads.info/choices/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand-purple underline"
              >
                {t("Digital Advertising Alliance opt-out")}
              </a>
              <br />•{" "}
              <a
                href="https://www.youronlinechoices.eu/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand-purple underline"
              >
                {t("European Interactive Digital Advertising Alliance")}
              </a>
              <br />
              <br />
              We do not control the cookies set by advertising providers. See
              our{" "}
              <Link
                to="/cookie-policy/"
                className="font-semibold text-brand-purple underline"
              >
                {t("Cookie Policy")}
              </Link>{" "}
              for how to manage advertising cookies.
            </p>
          ),
        },
        {
          heading: "AI usage tracking",
          body: (
            <p>
              To enforce the shared daily AI usage limit, we store an anonymous
              random identifier in your browser's localStorage and a count of
              successful AI generations per day. This identifier is a random
              token, it is not linked to your name, email, or identity. Failed
              AI requests do not consume your daily allowance.
            </p>
          ),
        },
        {
          heading: "Data sharing",
          body: (
            <p>
              We do not sell, trade, or rent your personal information to third
              parties. We may share non-personal, aggregated information with
              partners for analytics and improvement purposes. We may disclose
              information when required by law or to protect our rights and
              safety. When you use AI-powered features, your text description or
              image is sent to Google AI for processing, Google's privacy
              practices are governed by their own privacy policy.
            </p>
          ),
        },
        {
          heading: "Payments",
          body: (
            <p>
              Subscriptions and token purchases are processed securely by
              Paystack, our third-party payment provider.{" "}
              <strong>
                {t("We never see or store your card or bank details.")}
              </strong>{" "}
              When you make a purchase, your email address and order details
              (product, amount, and transaction reference) are shared with
              Paystack to process the payment and issue receipts. Paystack's
              handling of your payment information is governed by{" "}
              <a
                href="https://paystack.com/legal/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand-purple underline"
              >
                {t("Paystack's privacy policy")}
              </a>
              .
              <br />
              <br />
              We store a record of completed purchases (transaction reference,
              amount, and the tokens or plan credited to your account) so we can
              deliver what you paid for and provide support. Rewarded ads are
              always optional, you can earn credits by watching ads or purchase
              tokens directly, and paid purchases never require watching ads.
            </p>
          ),
        },
        {
          heading: "Data security",
          body: (
            <p>
              We take reasonable measures to protect your information using
              industry-standard security practices. User authentication is
              handled through Supabase Auth, which provides secure password
              hashing and session management. AI API keys are stored server-side
              and are never exposed to the browser. However, no method of
              transmission over the Internet or electronic storage is 100%
              secure.
            </p>
          ),
        },
        {
          heading: "Children's privacy",
          body: (
            <p>
              Our website and services are not directed to children under the
              age of 13. We do not knowingly collect personal information from
              children under 13. If you believe a child has provided us with
              personal information, please contact us so we can take appropriate
              action.
            </p>
          ),
        },
        {
          heading: "Your rights",
          body: (
            <p>
              If you have an account, you can request access to, correction of,
              or deletion of your personal data. You can withdraw cookie consent
              at any time using the "Cookie Preferences" link in the footer. You
              can also adjust your advertising preferences using the opt-out
              links provided in the Advertising section above. You can submit a
              formal request through our{" "}
              <Link to="/data-request" className="text-primary underline">
                data subject request page
              </Link>
              , and we will respond within 30 days.
            </p>
          ),
        },
        {
          heading: "GDPR (EU/EEA visitors)",
          body: (
            <p>
              For visitors in the EU/EEA, we act as the data controller for
              account data and analytics. Our lawful bases are contract
              (providing the service you signed up for), legitimate interests
              (security, fraud prevention, aggregate analytics), and consent
              (advertising cookies and marketing). EU visitors get only
              essential cookies until they consent; non-consenting visitors keep
              full access to the calculators. You may lodge a complaint with
              your local data protection authority. Data is stored on Supabase
              (EU regions) and Netlify edge infrastructure; see the Data
              security section for storage details.
            </p>
          ),
        },
        {
          heading: "CCPA/CPRA (California visitors)",
          body: (
            <p>
              California residents may request disclosure of the personal
              information we collect, request deletion, or opt out of any "sale"
              or "sharing" of personal information. We do not sell personal
              information for money. Advertising cookies may constitute
              "sharing" under California law; use the opt-out links in the
              Advertising section or submit a request through our data subject
              request page.
            </p>
          ),
        },
        {
          heading: "Changes to this policy",
          body: (
            <p>
              We may update this Privacy Policy from time to time. Material
              changes will be posted on this page with an updated date.
              Continued use of the Service after changes constitutes acceptance
              of the revised policy.
            </p>
          ),
        },
        {
          heading: "Contact",
          body: (
            <p>
              Questions about this privacy policy can be sent through our
              contact page or via WhatsApp. We will respond as soon as
              practical.
            </p>
          ),
        },
      ]}
    />
  );
}
