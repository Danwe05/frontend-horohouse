// How to delete a HoroHouse account. Google Play asks for this page's address (Data safety form).
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Delete your account | HoroHouse" };

const EMAIL = "privacy@horohouse.com";

const TEXT = {
    en: {
        title: "Delete your HoroHouse account",
        app: "In the HoroHouse app",
        steps: ["Open the Profile tab.", "Tap Login & security.", "Tap Delete next to “Delete your account” and confirm."],
        mail: "Without the app",
        mailBody: "Write to us from the email address of your account, with the subject “Delete my account”:",
        mailAfter: "We may ask you to confirm it’s you, and delete the account within 30 days.",
        goes: "What is deleted",
        goesBody: "Your name, email, phone number, photo and ID documents, sign-ins, saved homes, searches, history, notifications, payment numbers, student and language profiles. Your listings come off HoroHouse.",
        stays: "What is kept, without your details",
        staysBody: "Past bookings, payments, leases, reviews and messages stay for the other person or because the law asks for it. They show “Deleted user”.",
        first: "Upcoming stays, money in your wallet and running leases with tenants have to be settled first.",
    },
    fr: {
        title: "Supprimer votre compte HoroHouse",
        app: "Dans l’application HoroHouse",
        steps: ["Ouvrez l’onglet Profil.", "Touchez Connexion et sécurité.", "Touchez Supprimer à côté de « Supprimer votre compte » et confirmez."],
        mail: "Sans l’application",
        mailBody: "Écrivez-nous depuis l’adresse e-mail de votre compte, avec pour objet « Supprimer mon compte » :",
        mailAfter: "Nous pouvons vous demander de confirmer votre identité, et nous supprimons le compte sous 30 jours.",
        goes: "Ce qui est supprimé",
        goesBody: "Votre nom, e-mail, téléphone, photo et pièces d’identité, connexions, favoris, recherches, historique, notifications, numéros de paiement, profils étudiant et langues. Vos annonces sont retirées de HoroHouse.",
        stays: "Ce qui est conservé, sans vos coordonnées",
        staysBody: "Les réservations, paiements, baux, avis et messages passés restent pour l’autre personne ou parce que la loi l’exige. Ils affichent « Deleted user ».",
        first: "Les séjours à venir, l’argent de votre portefeuille et les baux en cours avec des locataires doivent être réglés avant.",
    },
};

export default async function DeleteAccountPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    const t = locale === "fr" ? TEXT.fr : TEXT.en;
    const h2 = "mt-10 mb-3 text-[20px] font-semibold text-[#222222]";
    const p = "text-[16px] leading-relaxed text-[#717171]";
    return (
        <main className="mx-auto max-w-2xl px-6 py-16">
            <h1 className="text-[32px] font-semibold tracking-tight text-[#222222]">{t.title}</h1>

            <h2 className={h2}>{t.app}</h2>
            <ol className={`${p} list-decimal space-y-1 pl-5`}>
                {t.steps.map((s) => <li key={s}>{s}</li>)}
            </ol>

            <h2 className={h2}>{t.mail}</h2>
            <p className={p}>
                {t.mailBody} <a className="font-medium text-[#222222] underline" href={`mailto:${EMAIL}`}>{EMAIL}</a>. {t.mailAfter}
            </p>

            <h2 className={h2}>{t.goes}</h2>
            <p className={p}>{t.goesBody}</p>

            <h2 className={h2}>{t.stays}</h2>
            <p className={p}>{t.staysBody}</p>

            <p className={`${p} mt-8`}>{t.first}</p>
        </main>
    );
}
