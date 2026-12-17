'use strict';

// Secret words for Imposter, grouped by the category hint the imposter gets.
const WORD_BANK = {
  Food: ['Pizza', 'Sushi', 'Hummus', 'Pancakes', 'Burger', 'Falafel', 'Ice cream', 'Popcorn', 'Spaghetti', 'Tacos', 'Shakshuka', 'Donut', 'Watermelon', 'Chocolate', 'Omelette', 'Croissant'],
  Animals: ['Penguin', 'Giraffe', 'Shark', 'Kangaroo', 'Octopus', 'Camel', 'Flamingo', 'Sloth', 'Elephant', 'Owl', 'Crocodile', 'Hedgehog', 'Dolphin', 'Lion', 'Parrot', 'Snail'],
  Places: ['Beach', 'Airport', 'Hospital', 'Library', 'Gym', 'Supermarket', 'Cinema', 'Zoo', 'Desert', 'Casino', 'Stadium', 'Museum', 'Wedding', 'Night club', 'Campsite', 'School'],
  Jobs: ['Pilot', 'Dentist', 'Chef', 'Firefighter', 'Teacher', 'DJ', 'Lifeguard', 'Barber', 'Magician', 'Astronaut', 'Plumber', 'Waiter', 'Lawyer', 'Farmer', 'Detective', 'Nurse'],
  Sports: ['Football', 'Basketball', 'Surfing', 'Boxing', 'Tennis', 'Skiing', 'Swimming', 'Bowling', 'Golf', 'Karate', 'Cycling', 'Yoga', 'Darts', 'Volleyball', 'Marathon', 'Ping pong'],
  Things: ['Umbrella', 'Toothbrush', 'Sunglasses', 'Remote control', 'Pillow', 'Backpack', 'Mirror', 'Candle', 'Headphones', 'Wallet', 'Ladder', 'Microwave', 'Guitar', 'Balloon', 'Scissors', 'Phone charger'],
  Vehicles: ['Bicycle', 'Submarine', 'Helicopter', 'Taxi', 'Tractor', 'Scooter', 'Train', 'Hot air balloon', 'Ambulance', 'Skateboard', 'Yacht', 'Bus', 'Motorcycle', 'Rocket', 'Truck', 'Canoe'],
};

const ALL_WORDS = Object.entries(WORD_BANK).flatMap(([category, words]) =>
  words.map((word) => ({ word, category, key: category + ':' + word }))
);

module.exports = { WORD_BANK, ALL_WORDS };
