// netlify/functions/get-bookings.js
const fetch = require('node-fetch');
const ical = require('ical');
const ICAL_URL = process.env.ICAL_URL;

function toISO(date) {
    // Formate la date en chaîne ISO (AAAA-MM-JJ)
    return date.toISOString().slice(0, 10);
}

function getBookedDates(icalData) {
    const bookedDates = new Set();
    const data = ical.parse(icalData);

    for (const k in data) {
        if (data.hasOwnProperty(k) && data[k].type === 'VEVENT') {
            const event = data[k];
            // Utiliser 'dtstart' et 'dtend' pour les réservations
            if (event.start && event.end) {
                // Les dates iCal sont souvent inclusives, donc on retire 1 jour à la fin (convention)
                const start = new Date(event.start);
                const end = new Date(event.end);
                
                // Parcourir chaque jour de l'événement (y compris le jour de début, mais exclure le jour de fin iCal)
                for (let d = new Date(start); d < end; d.setDate(d.getDate() + 1)) {
                    bookedDates.add(toISO(d));
                }
            }
        }
    }
    return Array.from(bookedDates);
}

exports.handler = async (event, context) => {
    if (!ICAL_URL) {
        return {
            statusCode: 500,
            body: JSON.stringify({ error: "ICAL_URL non configuré." }),
        };
    }
    
    try {
        // [1] Récupérer le contenu du fichier ICS
        const response = await fetch(ICAL_URL);
        const icalText = await response.text();

        // [2] Analyser et extraire la liste des dates bloquées
        const bookedDatesArray = getBookedDates(icalText);

        // [3] Retourner la liste formatée en JSON
        return {
            statusCode: 200,
            headers: {
                // Permet au navigateur de mettre en cache cette réponse pendant 1 heure
                'Cache-Control': 'public, max-age=3600', 
            },
            body: JSON.stringify({ bookedDates: bookedDatesArray }),
        };
    } catch (error) {
        console.error("Erreur lors de la récupération ou de l'analyse iCal:", error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: "Erreur de synchronisation du calendrier." }),
        };
    }
};