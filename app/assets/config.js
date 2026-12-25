/* Contact details and map sources: edit here. */
export const BRAND={
  whatsapp:'919441949091', phone:'+919441949091', website:'https://rishipeetam.com', email:'support@rishipeetam.com',
  instagram:'https://www.instagram.com/rishipeetam', youtube:'https://youtube.com/@rishipeetam', channel:'https://whatsapp.com/channel/0029Vb9MjLk0G0XgMgCly443',
  address:'101, Bliss Paradise, Shilpa Layout, Road No. 2, Hitech City, Hyderabad'
};
/* {z}/{y}/{x} are filled by the map. Before a public release put the address of a map account of your own here. */
export const MAPS={
  sat:{url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',native:19,by:'Powered by Esri · Maxar, Earthstar Geographics'},
  road:{url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',native:19,by:'© OpenStreetMap contributors'}
};
export const SEARCH='https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&q=';
export const REVERSE='https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&accept-language=en';   // which town and state a plot is in
export const HOME=[17.4483,78.3741];   // the map opens here until the phone knows its place
