/**
 * Library stand-ins until Trekkerz has its own trek photographs. Every photo on the site must be
 * listed here so its credit shows in the footer, as the licences require.
 */
export const PHOTOS = {
  peak: {
    src: '/images/stand-ins/pumori-1920.jpg',
    alt: 'Sunlit snow and rock pyramid of Pumori against a deep blue sky',
  },
  trail: {
    src: '/images/stand-ins/trail-netravati-1280.jpg',
    alt: 'Trekkers on a dirt path climbing a green grassy ridge in mist',
  },
  camp: {
    src: '/images/stand-ins/tent-zagedan-1280.jpg',
    alt: 'A small tent pitched on a steep grassy hillside in low evening light',
  },
} as const;

export const PHOTO_CREDITS = [
  { subject: 'Pumori, Nepal', author: 'Vyacheslav Argenberg', license: 'CC BY 4.0', href: 'https://commons.wikimedia.org/wiki/File:Pumori,_Nepal,_Asia.jpg' },
  { subject: 'Netravati peak trail', author: 'iMahesh', license: 'CC BY-SA 4.0', href: 'https://commons.wikimedia.org/wiki/File:Trekking_trail_of_Netravati_peak_from_the_summit_(Zoomed_in).jpg' },
  { subject: 'Zagedan Ridge camp', author: 'Vyacheslav Argenberg', license: 'CC BY 4.0', href: 'https://commons.wikimedia.org/wiki/File:Zagedan_Ridge,_Camping_tent,_Caucasus_Mountains.jpg' },
] as const;


