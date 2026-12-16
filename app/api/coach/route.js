import {failure} from '../../../lib/http.js';
// Feedback Coach now runs on saved reviews and is displayed only to the member.
export async function POST(){return failure('Feedback tone is analyzed automatically when a review is saved.',410);}
