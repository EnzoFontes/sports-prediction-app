import axios from 'axios';
async function run() {
    const r = await axios.get('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard');
    const game = r.data.events.find(e => e.competitions[0].odds);
    const odds = game.competitions[0].odds[0];
    console.log('Details:', odds.details);
    console.log('Over Under:', odds.overUnder);
}
run();
