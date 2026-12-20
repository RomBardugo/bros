// Player characters (from the design handoff). Shared by the server and the phones.
// Images live in /characters/<id>.svg. Bro (the mascot) is not in this list on purpose.
(function (root) {
  const CHARACTERS = [
    { id: "beer-guy", name: "The Beer Guy", short: "Beer Guy", line: "One more, then home.", bg: "#EC75A1" },
    { id: "smoker", name: "The Smoker", short: "Smoker", line: "Just going out for a sec.", bg: "#5CCBA6" },
    { id: "drunk", name: "The Drunk", short: "Drunk", line: "I'm fine. I'm FINE.", bg: "#9C90EE" },
    { id: "wired-one", name: "The Wired One", short: "Wired One", line: "Has not blinked since Friday.", bg: "#F4AC36" },
    { id: "drama-queen", name: "Drama Queen", short: "Drama Queen", line: "You will hear about this.", bg: "#F4AC36" },
    { id: "plant-dad", name: "The Plant Dad", short: "Plant Dad", line: "They all have names.", bg: "#5CCBA6" },
    { id: "always-hungry", name: "Always Hungry", short: "Always Hungry", line: "Are you finishing that?", bg: "#FFD98A" },
    { id: "clown", name: "The Clown", short: "Clown", line: "Never serious. Not once.", bg: "#8DBB4A" },
    { id: "snob", name: "The Snob", short: "Snob", line: "You would not get it.", bg: "#4A97E8" },
    { id: "always-tired", name: "Always Tired", short: "Always Tired", line: "Wake me when I win.", bg: "#BFD9F7" },
    { id: "gym-bro", name: "The Gym Bro", short: "Gym Bro", line: "Skipped leg day again.", bg: "#F2614C" },
    { id: "know-it-all", name: "The Know-it-all", short: "Know-it-all", line: "Well, actually...", bg: "#9C90EE" },
    { id: "influencer", name: "The Influencer", short: "Influencer", line: "Wait, do it again for the story.", bg: "#9C90EE" },
    { id: "crier", name: "The Crier", short: "Crier", line: "I'm just really happy.", bg: "#EC75A1" },
    { id: "uncle", name: "The Uncle", short: "Uncle", line: "Pulls a coin from your ear.", bg: "#F2614C" },
    { id: "conspiracy-guy", name: "Conspiracy Guy", short: "Conspiracy Guy", line: "That's what they want.", bg: "#C9BEFA" },
    { id: "tourist", name: "The Tourist", short: "Tourist", line: "Forgot the sunscreen.", bg: "#FFE08A" },
    { id: "dj", name: "The DJ", short: "DJ", line: "Give him the aux.", bg: "#4A97E8" },
    { id: "party-animal", name: "The Party Animal", short: "Party Animal", line: "Nobody knows who this is.", bg: "#4A97E8" },
    { id: "flirt", name: "The Flirt", short: "Flirt", line: "Winks at the waiter.", bg: "#FFD98A" },
    { id: "rebel", name: "The Rebel", short: "Rebel", line: "Rules? What rules?", bg: "#5CCBA6" },
  ];
  if (typeof module === 'object' && module.exports) module.exports = { CHARACTERS };
  else root.CHARACTERS = CHARACTERS;
})(this);
