// Words of the event hall form; what it shares with the home form comes from listing-form/texts,
// and the names of spaces, equipment and slots from the app's own words (hall_wizard.*).
import type { HallMissing, HallStep } from '@/lib/hall-form';

type S = Record<HallStep, string>;
const en = {
  step: { kind: 'Space', place: 'Address', capacity: 'Guests', events: 'Events', has: 'Included', photos: 'Photos', text: 'Name', price: 'Prices', extras: 'Caution and options', rules: 'Rules', contact: 'Contact', review: 'Check' } as S,
  head: { kind: 'What kind of space is it?', place: 'Where is it?', capacity: 'How many guests can sit?', events: 'Which events do you welcome?', has: 'What’s included in the price?', photos: 'Show it in photos', text: 'Give your hall a name', price: 'Set your prices', extras: 'Caution and paid options', rules: 'Your house rules', contact: 'How do we reach you?', review: 'Check your hall' } as S,
  intro: { kind: 'Guests search by the kind of space.', place: 'Look up the address, then drag the pin to the entrance.', capacity: 'It’s the first thing guests look at.', events: 'Choose all that apply.', has: 'Tick only what guests don’t pay extra for.', photos: 'At least {n}: the room set up, the outside, the kitchen, the toilets. The first one is the cover.', text: 'The name people know it by, and what makes it a good place.', price: 'Turn on the slots you offer. The lowest price shows on your listing.', extras: 'Both are optional.', rules: 'Guests read them before they ask for a date.', contact: '', review: 'This is what people see first.' } as S,
  need: { kind: 'Choose the kind of space', address: 'Add the address', city: 'Add the city', pin: 'Place the pin on the map', cameroon: 'The pin has to be in Cameroon', seated: 'Give the number of seated guests', events: 'Choose at least one event', other: 'Say which other events', photos: 'Add at least {n} photos', title: 'Add a name', slot: 'Turn on at least one slot', price: 'Add a price to each slot you turned on', extra: 'Each option needs a name and a price', phone: 'Add a phone number' } as Record<HallMissing, string>,
  seated: 'seated guests', standing: 'Standing guests', area: 'Area', chairs: 'Chairs', tables: 'Tables', parking: 'Parking spaces', details: 'More details', setting: 'Indoor or outdoor?',
  otherEvents: 'Which other events?', otherPh: 'Graduations, trade fairs…',
  name: 'Name', namePh: 'Salle Les Palmiers', desc: 'Description', descPh: 'The space, the setting, the access, what is close by…',
  weekend: 'Friday to Sunday', same: 'Same price', nextDay: 'ends the next day',
  caution: 'Refundable caution', options: 'Paid options', optionsSub: 'Guests add them to their request: decoration, extra chairs, sound…', option: 'Option', optionPh: 'Decoration', addOption: 'Add an option',
  end: 'Latest end of the event', noEnd: 'No limit', setup: 'Time to set up before', none: 'None', hours: '{n} h', notice: 'Book at least', sameDay: 'Same day', day1: '1 day ahead', days: '{n} days ahead',
  phone: 'Phone', whatsapp: 'WhatsApp', from: 'From', nothing: 'Nothing chosen',
  saved: 'Your hall is saved', login: 'Sign in to list your hall', doneTitle: 'Your hall is sent', okTitle: 'Your hall is online', missing: 'This hall can’t be found', draft: 'We kept what you had started. Photos have to be added again.', publish: 'Send my hall',
};
const fr: typeof en = {
  step: { kind: 'Espace', place: 'Adresse', capacity: 'Invités', events: 'Événements', has: 'Inclus', photos: 'Photos', text: 'Nom', price: 'Prix', extras: 'Caution et options', rules: 'Règles', contact: 'Contact', review: 'Vérifier' },
  head: { kind: 'Quel type d’espace est-ce ?', place: 'Où se trouve-t-il ?', capacity: 'Combien d’invités assis ?', events: 'Quels événements accueillez-vous ?', has: 'Qu’est-ce qui est inclus dans le prix ?', photos: 'Montrez-le en photos', text: 'Donnez un nom à votre salle', price: 'Fixez vos prix', extras: 'Caution et options payantes', rules: 'Votre règlement', contact: 'Comment vous joindre ?', review: 'Vérifiez votre salle' },
  intro: { kind: 'On cherche par type d’espace.', place: 'Cherchez l’adresse, puis glissez le repère sur l’entrée.', capacity: 'C’est la première chose que l’on regarde.', events: 'Choisissez tout ce qui convient.', has: 'Cochez seulement ce qui ne se paie pas en plus.', photos: 'Au moins {n} : la salle installée, l’extérieur, la cuisine, les toilettes. La première sert de couverture.', text: 'Le nom sous lequel on la connaît, et ce qui en fait un bon lieu.', price: 'Activez les créneaux que vous proposez. Le prix le plus bas s’affiche sur votre annonce.', extras: 'Les deux sont facultatives.', rules: 'On les lit avant de demander une date.', contact: '', review: 'Voici ce que l’on voit en premier.' },
  need: { kind: 'Choisissez le type d’espace', address: 'Ajoutez l’adresse', city: 'Ajoutez la ville', pin: 'Placez le repère sur la carte', cameroon: 'Le repère doit être au Cameroun', seated: 'Indiquez le nombre de places assises', events: 'Choisissez au moins un événement', other: 'Dites quels autres événements', photos: 'Ajoutez au moins {n} photos', title: 'Ajoutez un nom', slot: 'Activez au moins un créneau', price: 'Ajoutez un prix à chaque créneau activé', extra: 'Chaque option a besoin d’un nom et d’un prix', phone: 'Ajoutez un numéro de téléphone' },
  seated: 'places assises', standing: 'Places debout', area: 'Surface', chairs: 'Chaises', tables: 'Tables', parking: 'Places de parking', details: 'Plus de détails', setting: 'Intérieur ou extérieur ?',
  otherEvents: 'Quels autres événements ?', otherPh: 'Remises de diplômes, foires…',
  name: 'Nom', namePh: 'Salle Les Palmiers', desc: 'Description', descPh: 'L’espace, le cadre, l’accès, ce qu’il y a tout près…',
  weekend: 'Du vendredi au dimanche', same: 'Même prix', nextDay: 'fin le lendemain',
  caution: 'Caution remboursable', options: 'Options payantes', optionsSub: 'On les ajoute à la demande : décoration, chaises en plus, sono…', option: 'Option', optionPh: 'Décoration', addOption: 'Ajouter une option',
  end: 'Fin de l’événement au plus tard', noEnd: 'Pas de limite', setup: 'Temps d’installation avant', none: 'Aucun', hours: '{n} h', notice: 'Réserver au moins', sameDay: 'Le jour même', day1: '1 jour avant', days: '{n} jours avant',
  phone: 'Téléphone', whatsapp: 'WhatsApp', from: 'Dès', nothing: 'Rien de choisi',
  saved: 'Votre salle est enregistrée', login: 'Connectez-vous pour publier votre salle', doneTitle: 'Votre salle est envoyée', okTitle: 'Votre salle est en ligne', missing: 'Cette salle est introuvable', draft: 'Nous avons gardé ce que vous aviez commencé. Les photos sont à ajouter de nouveau.', publish: 'Envoyer ma salle',
};
export const HALL = { en, fr };
