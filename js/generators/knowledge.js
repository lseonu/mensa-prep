// General knowledge: test-takers report that the US admission battery opens with a
// section where you sort well-known names into categories. This drills that format.
const CATS = ['Athlete', 'Political leader', 'Musician or composer', 'Painter or sculptor', 'Scientist or inventor', 'Writer'];

export const PEOPLE = {
  Athlete: [
    'Muhammad Ali', 'Jesse Owens', 'Babe Ruth', 'Pelé', 'Serena Williams', 'Jackie Robinson', 'Nadia Comăneci', 'Jim Thorpe', 'Billie Jean King', 'Michael Jordan',
    'Usain Bolt', 'Diego Maradona', 'Martina Navratilova', 'Wayne Gretzky', 'Jack Nicklaus', 'Carl Lewis', 'Simone Biles', 'Roger Federer', 'Lionel Messi', 'Michael Phelps',
    'Hank Aaron', 'Joe DiMaggio', 'Arthur Ashe', 'Wilma Rudolph', 'Lou Gehrig', 'Steffi Graf', 'Mia Hamm', 'Bobby Orr', 'Jackie Joyner-Kersee', 'Rafael Nadal',
  ],
  'Political leader': [
    'Abraham Lincoln', 'Mahatma Gandhi', 'Winston Churchill', 'Nelson Mandela', 'Otto von Bismarck', 'Indira Gandhi', 'Simón Bolívar', 'Golda Meir', 'Franklin D. Roosevelt', 'Margaret Thatcher',
    'Charles de Gaulle', 'Jawaharlal Nehru', 'Theodore Roosevelt', 'Angela Merkel', 'James Madison', 'Kwame Nkrumah', 'William Gladstone', 'Mustafa Kemal Atatürk', 'George Washington', 'Sun Yat-sen',
    'Catherine the Great', 'Napoleon Bonaparte', 'Queen Victoria', 'Woodrow Wilson', 'Dwight D. Eisenhower', 'Benazir Bhutto', 'Mikhail Gorbachev', 'Lech Wałęsa', 'Jomo Kenyatta', 'John F. Kennedy',
  ],
  'Musician or composer': [
    'Ludwig van Beethoven', 'Louis Armstrong', 'Johann Sebastian Bach', 'Ella Fitzgerald', 'Frédéric Chopin', 'Duke Ellington', 'Igor Stravinsky', 'Aretha Franklin', 'Giuseppe Verdi', 'Miles Davis',
    'Wolfgang Amadeus Mozart', 'Billie Holiday', 'Pyotr Ilyich Tchaikovsky', 'John Coltrane', 'Franz Schubert', 'Johnny Cash', 'Johannes Brahms', 'Ray Charles', 'Antonio Vivaldi', 'Charlie Parker',
    'Claude Debussy', 'Nina Simone', 'George Gershwin', 'Joseph Haydn', 'Elvis Presley', 'Giacomo Puccini', 'Richard Wagner', 'B.B. King', 'Gustav Mahler', 'Chuck Berry',
  ],
  'Painter or sculptor': [
    'Claude Monet', 'Frida Kahlo', 'Rembrandt', 'Georgia O’Keeffe', 'Auguste Rodin', 'Henri Matisse', 'Johannes Vermeer', 'Jackson Pollock', 'Paul Cézanne', 'Mary Cassatt',
    'Vincent van Gogh', 'Pablo Picasso', 'Michelangelo', 'Salvador Dalí', 'Edgar Degas', 'Diego Rivera', 'Gustav Klimt', 'Edvard Munch', 'Raphael', 'Titian',
    'Francisco Goya', 'Diego Velázquez', 'Sandro Botticelli', 'Pierre-Auguste Renoir', 'Édouard Manet', 'Paul Gauguin', 'Andy Warhol', 'Henry Moore', 'Donatello', 'Wassily Kandinsky',
  ],
  'Scientist or inventor': [
    'Marie Curie', 'Isaac Newton', 'Nikola Tesla', 'Charles Darwin', 'Rosalind Franklin', 'Niels Bohr', 'Gregor Mendel', 'Alan Turing', 'Michael Faraday', 'Louis Pasteur',
    'Albert Einstein', 'Galileo Galilei', 'Thomas Edison', 'Ada Lovelace', 'Johannes Kepler', 'Max Planck', 'Alexander Fleming', 'Dmitri Mendeleev', 'James Watt', 'Alexander Graham Bell',
    'Enrico Fermi', 'Richard Feynman', 'Jane Goodall', 'Carl Linnaeus', 'Ernest Rutherford', 'James Clerk Maxwell', 'Barbara McClintock', 'Guglielmo Marconi', 'Edwin Hubble', 'Lise Meitner',
  ],
  Writer: [
    'Jane Austen', 'Leo Tolstoy', 'Mark Twain', 'Toni Morrison', 'Franz Kafka', 'Emily Dickinson', 'Gabriel García Márquez', 'Virginia Woolf', 'Homer', 'Chinua Achebe',
    'William Shakespeare', 'Charles Dickens', 'Fyodor Dostoevsky', 'Ernest Hemingway', 'George Orwell', 'Maya Angelou', 'Jorge Luis Borges', 'Herman Melville', 'Charlotte Brontë', 'Dante Alighieri',
    'Miguel de Cervantes', 'Victor Hugo', 'James Joyce', 'Edgar Allan Poe', 'Oscar Wilde', 'John Steinbeck', 'Langston Hughes', 'Mary Shelley', 'Anton Chekhov', 'Harper Lee',
  ],
};

export function knowledge(rng) {
  const cat = rng.pick(CATS);
  const name = rng.pick(PEOPLE[cat]);
  return {
    category: 'knowledge',
    title: 'Which category best fits this person?',
    promptHtml: `<div class="series">${name}</div>`,
    options: [...CATS],
    answerIndex: CATS.indexOf(cat),
    explanation: `${name}: ${cat.toLowerCase()}. On the real test, answer these instantly or guess and move on; there is no way to reason them out.`,
  };
}
