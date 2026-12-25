// Words for the messages page that the app doesn't have
export const CHAT = {
  en: {
    archived: 'Archived', choose: 'Choose a conversation', chooseSub: 'Your messages with hosts and guests open here.', online: 'Online now',
    call: 'Video call', callOff: 'They need to be online for a video call', block: 'Block', blockTitle: (n: string) => `Block ${n}?`,
    blockBody: 'You won’t be able to write to each other any more. You can unblock them in Account, under Privacy.', blocked: 'Person blocked', blockFailed: 'Could not block this person',
    voice: 'Voice message', voiceGone: 'This voice message can no longer be played', record: 'Record a voice message', stop: 'Stop recording', discard: 'Delete the recording', micDenied: 'Allow the microphone in your browser to record a message.',
    attach: 'Attach photos or a PDF', filesFailed: 'Could not send the files', tooBig: 'Up to 5 files, 15 MB each: photos, videos, sound or PDF.', removeFile: 'Remove', sendFailed: 'Message not sent',
    document: 'Document', callFailed: 'Could not start the call', about: 'About this conversation',
  },
  fr: {
    archived: 'Archivées', choose: 'Choisissez une conversation', chooseSub: 'Vos échanges avec les hôtes et les voyageurs s’ouvrent ici.', online: 'En ligne',
    call: 'Appel vidéo', callOff: 'La personne doit être en ligne pour un appel vidéo', block: 'Bloquer', blockTitle: (n: string) => `Bloquer ${n} ?`,
    blockBody: 'Vous ne pourrez plus vous écrire. Vous pouvez débloquer cette personne dans Compte, rubrique Confidentialité.', blocked: 'Personne bloquée', blockFailed: 'Impossible de bloquer cette personne',
    voice: 'Message vocal', voiceGone: 'Ce message vocal ne peut plus être lu', record: 'Enregistrer un message vocal', stop: 'Arrêter l’enregistrement', discard: 'Supprimer l’enregistrement', micDenied: 'Autorisez le micro dans votre navigateur pour enregistrer un message.',
    attach: 'Joindre des photos ou un PDF', filesFailed: 'Impossible d’envoyer les fichiers', tooBig: '5 fichiers au plus, 15 Mo chacun : photos, vidéos, son ou PDF.', removeFile: 'Retirer', sendFailed: 'Message non envoyé',
    document: 'Document', callFailed: 'Impossible de lancer l’appel', about: 'À propos de cette conversation',
  },
} as const;

/** The person on the other side */
export const otherOf = (c: any, me: string): any => c?.otherUser ?? c?.participants?.map((p: any) => p.userId).find((u: any) => String(u?._id ?? u) !== me);
