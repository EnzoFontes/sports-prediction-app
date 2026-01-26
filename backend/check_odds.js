import axios from 'axios';
async function run() {
    const r = await axios.get('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard');
    const game = r.data.events.find(e => e.competitions[0].odds);
    console.log(JSON.stringify(game.competitions[0].odds[0], null, 2));
}
run();
