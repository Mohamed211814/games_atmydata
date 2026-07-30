import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const whitelistGames = [
      { name: 'Adopt Me! (Roblox)', slug: 'adopt-me' },
      { name: 'AFK Arena', slug: 'afk-arena' },
      { name: 'Among Us', slug: 'among-us' },
      { name: 'Apex Legends', slug: 'apex-legends' },
      { name: 'Arena Breakout: Infinite', slug: 'arena-breakout-infinite' },
      { name: 'Ark: Survival Evolved', slug: 'ark-survival-evolved' },
      { name: 'Arknights', slug: 'arknights' },
      { name: 'Bee Swarm Simulator', slug: 'bee-swarm-simulator' },
      { name: 'Blood Strike', slug: 'blood-strike' },
      { name: 'Blox Fruits (Roblox)', slug: 'blox-fruits-roblox' },
      { name: 'Brawl Stars', slug: 'brawl-stars' },
      { name: 'Brawlhalla', slug: 'brawlhalla' },
      { name: 'Browndust 2', slug: 'browndust-2' },
      { name: 'Call of Duty Mobile', slug: 'call-of-duty-mobile' },
      { name: 'Call of Duty: Modern Warfare 2', slug: 'call-of-duty-modern-warfare-2' },
      { name: 'Candy Crush Saga', slug: 'candy-crush-saga' },
      { name: 'Captain Tsubasa: Dream Team', slug: 'captain-tsubasa-dream-team' },
      { name: 'Chess', slug: 'chess' },
      { name: 'Clash of Clans (CoC)', slug: 'clash-of-clans' },
      { name: 'Clash Royale', slug: 'clash-royale' },
      { name: 'Cookie Run: Kingdom', slug: 'cookie-run-kingdom' },
      { name: 'Counter Strike 2 (CS2)', slug: 'cs2' },
      { name: 'Darkorbit', slug: 'darkorbit' },
      { name: 'Deadlock', slug: 'deadlock' },
      { name: 'Delta Force', slug: 'delta-force' },
      { name: 'Destiny 2', slug: 'destiny-2' },
      { name: 'Dota 2', slug: 'dota-2' },
      { name: 'Dragon Ball Legends', slug: 'dragon-ball-legends' },
      { name: 'EA Sports FC 25', slug: 'ea-sports-fc-25' },
      { name: 'Etheria Restart', slug: 'etheria-restart' },
      { name: 'Evertale', slug: 'evertale' },
      { name: 'Fisch (Roblox)', slug: 'fisch-roblox' },
      { name: 'Fortnite', slug: 'fortnite' },
      { name: 'Fragpunk', slug: 'fragpunk' },
      { name: 'Geometry Dash', slug: 'geometry-dash' },
      { name: 'Genshin Impact', slug: 'genshin-impact' },
      { name: 'Hay Day', slug: 'hay-day' },
      { name: 'Hearthstone', slug: 'hearthstone' },
      { name: 'Hero Siege', slug: 'hero-siege' },
      { name: 'Hill Climb Racing 2', slug: 'hill-climb-racing-2' },
      { name: 'Honkai: Star Rail', slug: 'honkai-star-rail' },
      { name: 'Honor of Kings', slug: 'honor-of-kings' },
      { name: 'Infinite Magicraid', slug: 'infinite-magicraid' },
      { name: 'Jujutsu Kaisen Phantom Parade', slug: 'jujutsu-kaisen-phantom-parade' },
      { name: 'Kaiju No. 8: The Game', slug: 'kaiju-no-8-the-game' },
      { name: 'League of Legends (LoL)', slug: 'league-of-legends' },
      { name: 'Marvel Rivals', slug: 'marvel-rivals' },
      { name: 'Mobile Legends', slug: 'mobile-legends' },
      { name: 'Mortal Kombat Mobile', slug: 'mortal-kombat-mobile' },
      { name: 'Naraka: Bladepoint', slug: 'naraka-bladepoint' },
      { name: 'Once Human', slug: 'once-human' },
      { name: 'Paladins', slug: 'paladins' },
      { name: 'PUBG Mobile', slug: 'pubg-mobile' },
      { name: 'Roblox', slug: 'roblox' },
      { name: 'Rocket League', slug: 'rocket-league' },
      { name: 'Smite', slug: 'smite' },
      { name: 'Snowbreak: Containment Zone', slug: 'snowbreak-containment-zone' },
      { name: 'Solo Leveling: Arise', slug: 'solo-leveling-arise' },
      { name: 'Standoff 2', slug: 'standoff-2' },
      { name: 'Star Wars', slug: 'star-wars' },
      { name: 'Team Fortress 2', slug: 'team-fortress-2' },
      { name: 'The Finals', slug: 'the-finals' },
      { name: 'The Seven Deadly Sins: Idle Adventure', slug: 'the-seven-deadly-sins-idle-adventure' },
      { name: 'War Thunder', slug: 'war-thunder' },
      { name: 'Warframe', slug: 'warframe' },
      { name: 'Wuthering Waves', slug: 'wuthering-waves' },
      { name: 'Yu-Gi-Oh! Duel Links', slug: 'yu-gi-oh-duel-links' },
      { name: 'Yu-Gi-Oh! Master Duel', slug: 'yu-gi-oh-master-duel' },
      { name: 'Zenless Zone Zero', slug: 'zenless-zone-zero' },
      { name: '99 Nights in the Forest', slug: '99-nights-in-the-forest' },
      { name: 'Arknights', slug: 'arknights' }
    ];

    // Map to required target structure
    const games = whitelistGames.map(g => ({
      name: g.name,
      slug: g.slug,
      url: `https://www.itemku.com/en/g/${g.slug}/akun`
    }));

    // Sort alphabetically by name
    games.sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json(games);
  } catch (err: any) {
    console.error('Games list error:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
