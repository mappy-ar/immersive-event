-- Demo seed: two Rosario events with organizer content in ES / EN / PT
with ev as (
  insert into public.live_events (slug,title,tagline,synopsis,category,starts_at,ends_at,venue_name,address,lat,lng,geofence_m,cover_url,photos,organizer_name,dress_code,bring,organizer_notes,stream_url)
  values (
    'sunset-rio',
    '{"es":"Sunset en el Río","en":"Sunset by the River","pt":"Pôr do Sol no Rio"}',
    '{"es":"DJ set + terraza frente al Paraná","en":"DJ set + rooftop facing the Paraná river","pt":"DJ set + terraço de frente para o Paraná"}',
    '{"es":"El sol cae sobre el Paraná, las islas se tiñen de violeta y arranca el set. Tres horas de house melódico, tragos de autor y la mejor vista de Rosario. Vos elegís el próximo tema.","en":"The sun sets over the Paraná, the islands turn purple and the set begins. Three hours of melodic house, signature drinks and the best view in Rosario. You pick the next track.","pt":"O sol se põe sobre o Paraná, as ilhas ficam roxas e o set começa. Três horas de house melódico, drinks autorais e a melhor vista de Rosário. Você escolhe a próxima música."}',
    'music',
    date_trunc('hour', now()) + interval '3 days' + interval '1 hour',
    date_trunc('hour', now()) + interval '3 days' + interval '5 hours',
    'Terraza Costanera','Av. de la Costa Estanislao López 2550, Rosario',-32.9325,-60.6460,150,
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&q=70',
    '["https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=800&q=60","https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=800&q=60","https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?w=800&q=60"]',
    'Mappy Sessions',
    '{"es":"Casual de verano, algo violeta suma","en":"Summer casual, something purple is a plus","pt":"Casual de verão, algo roxo é um bônus"}',
    '{"es":["Lentes de sol","Abrigo liviano para la noche","DNI","Repelente"],"en":["Sunglasses","Light jacket for the night","ID","Bug spray"],"pt":["Óculos de sol","Casaco leve para a noite","Documento","Repelente"]}',
    '{"es":"Llegá antes de las 20:30 para ver el atardecer completo. Hay bicicletero en la entrada.","en":"Arrive before 8:30 PM to catch the full sunset. Bike parking at the entrance.","pt":"Chegue antes das 20:30 para ver o pôr do sol completo. Bicicletário na entrada."}',
    'https://www.youtube.com/embed/jfKfPfyJRdk'
  ) returning id
), m as (
  insert into public.live_menu_items (event_id,name,emoji,price,sort)
  select ev.id, x.name::jsonb, x.emoji, x.price, x.sort from ev, (values
    ('{"es":"Fernet con coca","en":"Fernet & Coke","pt":"Fernet com coca"}','🥃',4500,1),
    ('{"es":"Cerveza artesanal","en":"Craft beer","pt":"Cerveja artesanal"}','🍺',3800,2),
    ('{"es":"Gin tonic violeta","en":"Purple gin tonic","pt":"Gin tônica roxa"}','🍸',5200,3),
    ('{"es":"Agua sin gas","en":"Still water","pt":"Água sem gás"}','💧',1500,4),
    ('{"es":"Papas con cheddar","en":"Cheddar fries","pt":"Batata com cheddar"}','🍟',4200,5),
    ('{"es":"Choripán","en":"Choripán sandwich","pt":"Choripán"}','🌭',3900,6)
  ) as x(name,emoji,price,sort) returning 1
), p as (
  insert into public.live_participants (event_id,device_id,display_name,avatar,status)
  select ev.id, 'seed-'||n, x.name, x.av, 'joined' from ev, (values
    (1,'Sofi','🌻'),(2,'Juanma','🎧'),(3,'Caro','🦋'),(4,'Nico','🛹'),(5,'Lu','🌙'),(6,'Tomi','🔥'),(7,'Agus','🍀'),(8,'Meli','🎈')
  ) as x(n,name,av) returning 1
), pl as (
  insert into public.live_polls (event_id,question,options)
  select ev.id,
   '{"es":"¿Qué querés que suene al cierre?","en":"What should close the night?","pt":"O que deve fechar a noite?"}',
   '[{"es":"Rock nacional","en":"Argentine rock","pt":"Rock argentino"},{"es":"Cumbia","en":"Cumbia","pt":"Cumbia"},{"es":"Más house","en":"More house","pt":"Mais house"}]'
  from ev returning 1
), s as (
  insert into public.live_songs (event_id,device_id,display_name,title,artist,votes)
  select ev.id,'seed-2','Juanma','Innerbloom','RÜFÜS DU SOL',6 from ev
  union all select ev.id,'seed-3','Caro','Persiana Americana','Soda Stereo',4 from ev
  returning 1
)
insert into public.live_messages (event_id,device_id,display_name,avatar,kind,body)
select ev.id,'seed-1','Sofi','🌻','chat','¡Nos vemos ahí! ¿Alguien va en bici desde Pichincha?' from ev
union all select ev.id,'seed-6','Tomi','🔥','chat','See you there 🔥' from ev;

insert into public.live_events (slug,title,tagline,synopsis,category,starts_at,ends_at,venue_name,address,lat,lng,cover_url,organizer_name,dress_code,bring,organizer_notes,features)
values ('run-costanera',
 '{"es":"Running Costanera 5K","en":"Riverside 5K Run","pt":"Corrida Costanera 5K"}',
 '{"es":"Corremos juntos al amanecer","en":"We run together at sunrise","pt":"Corremos juntos ao amanhecer"}',
 '{"es":"5 kilómetros por la costanera, ritmo libre, mate al final.","en":"5 km along the riverside, any pace, mate at the finish line.","pt":"5 km pela orla, ritmo livre, chimarrão no final."}',
 'sport', date_trunc('day', now()) + interval '6 days' + interval '10 hours', date_trunc('day', now()) + interval '6 days' + interval '12 hours',
 'Monumento a la Bandera','Santa Fe 581, Rosario',-32.9476,-60.6305,
 'https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?w=1200&q=70','Rosario Runners',
 '{"es":"Ropa deportiva","en":"Sportswear","pt":"Roupa esportiva"}',
 '{"es":["Agua","Gorra"],"en":["Water","Cap"],"pt":["Água","Boné"]}',
 '{"es":"Punto de encuentro: escalinata del Monumento.","en":"Meeting point: Monument stairs.","pt":"Ponto de encontro: escadaria do Monumento."}',
 '{"menu":false,"music":false,"polls":true,"chat":true,"stream":false,"alerts":true}');

-- Post-event demo content
with ev as (select id from live_events where slug='sunset-rio')
insert into live_messages (event_id,device_id,display_name,avatar,kind,body)
select ev.id,'organizer','Mappy Sessions','🎤','organizer',x from ev, (values
 ('¡Gracias por venir! Fue una noche increíble frente al río 💜'),
 ('Las fotos oficiales se suben mañana. Subí las tuyas acá abajo.'),
 ('Próxima fecha: enero. Te avisamos por Mappy.')) v(x);
with ev as (select id from live_events where slug='sunset-rio')
insert into live_reviews (event_id,device_id,display_name,avatar,stars,body)
select ev.id,d,n,a,s,b from ev,(values
 ('seed-1','Sofi','🌻',5,'El atardecer + el set = perfecto. Volvería mañana.'),
 ('seed-2','Juanma','🎧',4,'Muy buena música, la barra un poco lenta.'),
 ('seed-6','Tomi','🔥',5,'Best night in Rosario')) v(d,n,a,s,b);
with ev as (select id from live_events where slug='sunset-rio')
insert into live_photos (event_id,device_id,display_name,url)
select ev.id,d,n,u from ev,(values
 ('seed-1','Sofi','https://images.unsplash.com/photo-1506157786151-b8491531f063?w=600&q=60'),
 ('seed-3','Caro','https://images.unsplash.com/photo-1429962714451-bb934ecdc4ec?w=600&q=60'),
 ('seed-6','Tomi','https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=600&q=60'),
 ('seed-5','Lu','https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=600&q=60')) v(d,n,u);
