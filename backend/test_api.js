import axios from 'axios';

const endpoints = {
    nfl: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard',
    nba: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard',
    soccer: 'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard'
};

async function checkOdds(sport) {
    try {
        const response = await axios.get(endpoints[sport]);
        console.log(`\n--- ${sport.toUpperCase()} ---`);
        const events = response.data.events || [];
        console.log(`Events: ${events.length}`);

        events.forEach(event => {
            const status = event.status.type.name;
            const odds = event.competitions[0].odds;
            console.log(`Game: ${event.name} (${status})`);
            if (odds && odds.length > 0) {
                console.log(`  ODDS FOUND: ${odds[0].details}`);
            } else {
                console.log(`  no odds`);
            }
        });
    } catch (error) {
        console.error(`Error ${sport}: ${error.message}`);
    }
}

async function run() {
    await checkOdds('nba');
    await checkOdds('nfl');
    await checkOdds('soccer');
}

run();
