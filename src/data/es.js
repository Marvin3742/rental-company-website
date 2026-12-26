// Spanish for the public site, keyed by the exact English text (see src/lib/i18n.js).
// The keys must match the English character for character, including curly
// apostrophes (’) and placeholders like {name}. Anything missing here shows in
// English. `npm test` (tests/i18n.test.js) lists English site text with no entry.
// Tone: usted, Latin American Spanish ("renta", "carpa", "tobogán acuático").
const ES = {
  // ─── Header, footer, contact ────────────────────────────────────────────────
  HOME: "INICIO",
  RENT: "RENTAR",
  "ABOUT & FAQ": "NOSOTROS Y PREGUNTAS",
  GALLERY: "GALERÍA",
  "{name} home": "{name}, inicio",
  Primary: "Principal",
  "Cart, empty": "Carrito, vacío",
  "Cart, 1 item": "Carrito, 1 artículo",
  "Cart, {n} items": "Carrito, {n} artículos",
  "Open menu": "Abrir menú",
  "Close menu": "Cerrar menú",
  "Follow us on Facebook": "Síganos en Facebook",
  "Family-owned in {city}.": "Negocio familiar en {city}.",
  "Privacy Policy": "Política de privacidad",
  "Call us to book": "Llámenos para reservar",
  "Mon–Sun, 8am–7pm": "Lun–Dom, 8am–7pm",
  "Contact us": "Contáctenos",
  Close: "Cerrar",
  "Call us": "Llámenos",
  "Text us": "Escríbanos",
  "Call to Book": "Llame para reservar",
  "Call {phone} to book your party": "Llame al {phone} para reservar su fiesta",

  // ─── Home ───────────────────────────────────────────────────────────────────
  "Family-owned event rentals serving the Naples, FL area. Tents, tables, chairs, and inflatables. Free delivery & setup in Naples.":
    "Renta de artículos para fiestas, negocio familiar en el área de Naples, FL. Carpas, mesas, sillas e inflables. Entrega e instalación gratis en Naples.",
  "View Rentals": "Ver rentas",
  "Popular Items": "Lo más rentado",
  "See all": "Ver todo",
  "Event packages": "Paquetes para eventos",
  "Free delivery & setup in Naples.": "Entrega e instalación gratis en Naples.",
  "Individual rentals": "Artículos individuales",
  "Family-owned party rentals in Naples, Bonita Springs & Marco Island, FL. Tents, tables, chairs and water slides. Free delivery & setup in Naples.":
    "Renta de artículos para fiestas en Naples, Bonita Springs y Marco Island, FL. Negocio familiar. Carpas, mesas, sillas y toboganes acuáticos. Entrega e instalación gratis en Naples.",

  // ─── Rentals page ───────────────────────────────────────────────────────────
  Rentals: "Rentas",
  "Browse our event rental packages and individual items. Tents, tables, chairs, and water slides. Free delivery & setup in Naples.":
    "Vea nuestros paquetes y artículos para fiestas. Carpas, mesas, sillas y toboganes acuáticos. Entrega e instalación gratis en Naples.",
  "Why book with us": "Por qué reservar con nosotros",
  "Free Delivery in Naples": "Entrega gratis en Naples",
  "Reserve Online with a {depositPct}% Deposit": "Reserve en línea con un depósito del {depositPct}%",
  "Reserve Online, Pay on Delivery": "Reserve en línea, pague al recibir",
  "TENTS, TABLES, AND CHAIRS": "CARPAS, MESAS Y SILLAS",
  INFLATABLES: "INFLABLES",
  PACKAGES: "PAQUETES",
  "Save 10% when you book one of our packages.": "Ahorre 10% al reservar uno de nuestros paquetes.",
  "Couldn’t load rentals. Please refresh.": "No se pudieron cargar las rentas. Por favor, recargue la página.",
  "Loading rentals…": "Cargando rentas…",
  "No photo yet": "Sin foto todavía",
  "Show previous photo of {name}": "Ver la foto anterior de {name}",
  "Show next photo of {name}": "Ver la siguiente foto de {name}",
  "Show photo {n} of {name}": "Ver la foto {n} de {name}",
  "{name} setup": "{name} instalado",
  "Add to cart": "Agregar al carrito",
  "Added to cart": "Agregado al carrito",
  "Add {name} to cart": "Agregar {name} al carrito",
  "Add {n} {name} to cart": "Agregar {n} {name} al carrito",
  "View cart": "Ver carrito",
  "Dismiss notification": "Cerrar aviso",

  // ─── Catalog (names and descriptions from the database) ─────────────────────
  // "Package #N" and "<name> x N" are handled in i18n.js; only the names go here.
  day: "día",
  each: "unidad",
  "20×30 Premium Frame Tent": "Carpa Premium de estructura 20×30",
  "20×20 Premium Frame Tent": "Carpa Premium de estructura 20×20",
  "600 sqft tent, seating for up to 76 guests. Setup & breakdown included.":
    "Carpa de 600 pies², con lugar para hasta 76 invitados sentados. Incluye instalación y desmontaje.",
  "400 sqft tent, seating for up to 54 guests. Setup & breakdown included.":
    "Carpa de 400 pies², con lugar para hasta 54 invitados sentados. Incluye instalación y desmontaje.",
  "6FT White Folding Table": "Mesa plegable blanca de 6 pies",
  "8FT White Folding Table": "Mesa plegable blanca de 8 pies",
  "Seats 6-8 guests": "Para 6 a 8 personas",
  "Seats 8-10 guests": "Para 8 a 10 personas",
  "Plastic Folding Chairs": "Sillas plegables de plástico",
  "35FT Cayman Shark Attack Dual Lane Slip N Slide": "Tobogán acuático doble Cayman Shark Attack de 35 pies (Slip N Slide)",
  "35ft L x 9.4ft W x 13ft H": "35 pies de largo x 9.4 de ancho x 13 de alto",
  "18FT Baja Splash Dual Lane Waterslide": "Tobogán acuático doble Baja Splash de 18 pies",
  "32.5ft L x 19ft W x 18ft H": "32.5 pies de largo x 19 de ancho x 18 de alto",

  // ─── Cart ───────────────────────────────────────────────────────────────────
  Cart: "Carrito",
  "Review your event rental cart.": "Revise su carrito de rentas.",
  "Your cart": "Su carrito",
  "Your cart is empty.": "Su carrito está vacío.",
  "Browse rentals": "Ver rentas",
  "Decrease quantity of {name}": "Quitar uno de {name}",
  "Increase quantity of {name}": "Agregar uno más de {name}",
  "Quantity of {name}": "Cantidad de {name}",
  "Remove {name} from cart": "Quitar {name} del carrito",
  Subtotal: "Subtotal",
  "Add {more} more to skip the {fee} small-order fee.":
    "Agregue {more} más para no pagar el cargo de {fee} por pedido pequeño.",
  "Pick your event date and confirm availability at checkout. Taxes and any delivery fee are added there.":
    "Al pagar, elija la fecha de su evento y confirme la disponibilidad. Ahí se suman los impuestos y el costo de entrega, si aplica.",
  "Proceed to checkout": "Continuar con la reserva",
  "Continue browsing": "Seguir viendo",

  // ─── Checkout ───────────────────────────────────────────────────────────────
  Checkout: "Reservar",
  "Book your event rentals online.": "Reserve en línea las rentas para su evento.",
  "to get started.": "para comenzar.",
  "Read this before booking": "Lea esto antes de reservar",
  "A few important things to check so your delivery day goes smoothly:":
    "Algunas cosas importantes para que el día de la entrega todo salga bien:",
  "Make sure you have enough clear, level space for everything you're renting. If you're unsure about sizes, measure your space or call us before booking.":
    "Asegúrese de tener suficiente espacio despejado y plano para todo lo que va a rentar. Si no está seguro de las medidas, mida el espacio o llámenos antes de reservar.",
  "Water slides & inflatables: we provide a 150 ft hose and extension cord. A water source and a power outlet must be within 150 ft of where the unit will be set up.":
    "Toboganes acuáticos e inflables: nosotros llevamos una manguera y una extensión eléctrica de 150 pies. Debe haber una llave de agua y un enchufe a menos de 150 pies de donde se instalará.",
  "Please add anything important to the Delivery notes field below — especially the surface the rental will sit on (grass, concrete, turf, pavers, or dirt) and anything that affects access, like gates, stairs, slopes, or narrow walkways.":
    "Escriba cualquier cosa importante en el campo de Notas de entrega más abajo, sobre todo la superficie donde se pondrá la renta (pasto, concreto, pasto sintético, adoquines o tierra) y lo que afecte el acceso, como portones, escaleras, pendientes o pasillos angostos.",
  "Deposit & cancellation: a {depositPct}% deposit secures your date. Cancel 3 or more days before your event for a full refund; last-minute cancellations keep the {depositPct}% deposit.":
    "Depósito y cancelación: un depósito del {depositPct}% asegura su fecha. Si cancela 3 días o más antes de su evento, le devolvemos todo; en cancelaciones de último momento nos quedamos con el depósito del {depositPct}%.",
  "Payment & cancellation: no deposit needed. Reserve now and pay on delivery, or pay in full today. Prepaid orders cancelled 3 or more days before your event get a full refund; last-minute cancellations of prepaid orders incur a 15% fee.":
    "Pago y cancelación: no se necesita depósito. Reserve ahora y pague al recibir, o pague todo hoy. Si un pedido pagado se cancela 3 días o más antes del evento, le devolvemos todo; las cancelaciones de último momento de pedidos pagados tienen un cargo del 15%.",
  "Choose your event date": "Elija la fecha de su evento",
  "Checking availability…": "Revisando disponibilidad…",
  "Everything in your cart is available on {date}.": "Todo lo de su carrito está disponible el {date}.",
  "{date} is unavailable for delivery. Please choose another date.":
    "No hay entregas el {date}. Por favor, elija otra fecha.",
  "Some items aren’t available on {date} in the quantity you selected. Try another date, reduce quantities, or call us.":
    "Algunos artículos no están disponibles el {date} en la cantidad que eligió. Pruebe otra fecha, reduzca las cantidades o llámenos.",
  "Delivery & pickup": "Entrega y recogida",
  "What is the latest you need us to be there by and what is the earliest we can come and pick up your equipment? These are preferences,":
    "¿A más tardar a qué hora necesita que lleguemos y desde qué hora podemos pasar a recoger el equipo? Son preferencias,",
  "we’ll call to confirm exact times": "le llamaremos para confirmar las horas exactas",
  "Latest drop-off time needed": "Hora máxima de entrega",
  "Earliest pickup time": "Hora más temprana de recogida",
  "Same-day pickup if possible (6-8 PM)": "Recoger el mismo día si es posible (6-8 PM)",
  "Your details": "Sus datos",
  "Full name": "Nombre completo",
  Email: "Correo electrónico",
  Phone: "Teléfono",
  "We save your details as you go, so if you don’t finish booking we may reach out to help.":
    "Guardamos sus datos mientras escribe; si no termina la reserva, podríamos contactarle para ayudarle.",
  "Street address": "Dirección",
  "Apt / Unit": "Apto / Unidad",
  "(optional)": "(opcional)",
  City: "Ciudad",
  State: "Estado",
  "ZIP code": "Código postal",
  "Enter a 5-digit ZIP.": "Escriba un código postal de 5 dígitos.",
  "Delivery notes": "Notas de entrega",
  Payment: "Pago",
  "Pay in full now": "Pagar todo ahora",
  "Reserve now, pay on delivery": "Reserve ahora, pague al recibir",
  "Pay {pct}% deposit now": "Pagar ahora un depósito del {pct}%",
  "{amount} balance collected on delivery": "{amount} de saldo se paga al recibir",
  "{amount} balance collected on delivery.": "{amount} de saldo se paga al recibir.",
  "Order summary": "Resumen del pedido",
  Delivery: "Entrega",
  "enter address": "escriba la dirección",
  "calculating…": "calculando…",
  "check address": "revise la dirección",
  Free: "Gratis",
  "call us": "llámenos",
  "Small order fee": "Cargo por pedido pequeño",
  "That address is outside our delivery area. Please call {phone} to book.":
    "Esa dirección está fuera de nuestra área de entrega. Por favor, llame al {phone} para reservar.",
  "We couldn't verify that address. Please double-check it, or call us to book.":
    "No pudimos verificar esa dirección. Por favor, revísela o llámenos para reservar.",
  "Couldn't check delivery for that address. Please verify it or call us.":
    "No pudimos revisar la entrega para esa dirección. Por favor, verifíquela o llámenos.",
  "Discount ({code})": "Descuento ({code})",
  remove: "quitar",
  "Discount code": "Código de descuento",
  "Checking…": "Revisando…",
  Apply: "Aplicar",
  "That code has already been used.": "Ese código ya se usó.",
  "That code isn't valid.": "Ese código no es válido.",
  "Couldn't check that code.": "No pudimos revisar ese código.",
  "Sales tax": "Impuesto de venta",
  "Sales tax ({rate})": "Impuesto de venta ({rate})",
  "Due now": "A pagar ahora",
  "Reserving…": "Reservando…",
  "Reserve my date": "Reservar mi fecha",
  "Redirecting…": "Redirigiendo…",
  "Continue to payment": "Continuar al pago",
  "By booking you agree to our": "Al reservar, usted acepta nuestra",
  "Pick an available date and fill in your details to continue.":
    "Elija una fecha disponible y llene sus datos para continuar.",
  "Back to cart": "Volver al carrito",
  "Confirm your reservation": "Confirme su reserva",
  "Confirm reservation": "Confirmar reserva",
  "Go back": "Volver",
  "You’re booking your rentals for": "Está reservando sus rentas para el",
  ", delivered to": ", con entrega en",
  "Nothing is charged now.": "No se cobra nada ahora.",
  "is due on delivery, and we’ll call you to confirm delivery and pickup times.":
    "se paga al recibir, y le llamaremos para confirmar las horas de entrega y recogida.",
  "No longer available for this date: {items}. Please pick another date or reduce quantities.":
    "Ya no está disponible para esta fecha: {items}. Por favor, elija otra fecha o reduzca las cantidades.",
  "Something went wrong. Please try again.": "Algo salió mal. Por favor, intente de nuevo.",

  // Messages the server sends back (shown as they arrive; these are the common ones).
  "That address is outside our 50-mile delivery area. Please call us to arrange.":
    "Esa dirección está fuera de nuestra área de entrega de 50 millas. Por favor, llámenos para organizarlo.",
  "We couldn't verify that delivery address. Please double-check it or call us.":
    "No pudimos verificar esa dirección de entrega. Por favor, revísela o llámenos.",
  "This date is unavailable for delivery.": "No hay entregas en esta fecha.",
  "This date is fully booked for delivery.": "Esta fecha ya está llena de entregas.",
  "That discount code doesn't exist.": "Ese código de descuento no existe.",
  "That discount code has already been used.": "Ese código de descuento ya se usó.",
  "Too many requests — please wait a bit and try again.": "Demasiados intentos. Por favor, espere un momento y vuelva a intentarlo.",
  "Our payment options just changed. Please refresh the page and choose again.":
    "Nuestras opciones de pago acaban de cambiar. Por favor, recargue la página y elija de nuevo.",
  "Invalid email address": "Correo electrónico no válido",

  // ─── After checkout ─────────────────────────────────────────────────────────
  "No booking reference found": "No se encontró la referencia de la reserva",
  "We couldn’t find your booking. If you were charged, please call us and we’ll sort it out.":
    "No encontramos su reserva. Si se le hizo un cargo, por favor llámenos y lo resolvemos.",
  "Back to rentals": "Volver a las rentas",
  "Finalizing your booking": "Terminando su reserva",
  "Hang tight while we confirm your booking.": "Espere un momento mientras confirmamos su reserva.",
  "Booking confirmed": "Reserva confirmada",
  "Thank you, {name}. Your rentals are reserved for": "Gracias, {name}. Sus rentas están reservadas para el",
  ". We’ll call to confirm your exact delivery and pickup times, and a confirmation email is on its way.":
    ". Le llamaremos para confirmar las horas exactas de entrega y recogida, y le enviamos un correo de confirmación.",
  "Booking reference": "Referencia de la reserva",
  "Paid today": "Pagado hoy",
  "Balance on delivery": "Saldo al recibir",
  Done: "Listo",
  "Payment received": "Pago recibido",
  "Your booking is being finalized — you’ll get an email confirmation shortly. If anything looks off, give us a call.":
    "Estamos terminando su reserva; pronto recibirá un correo de confirmación. Si algo no se ve bien, llámenos.",
  "Back home": "Volver al inicio",
  "This booking didn’t complete": "Esta reserva no se completó",
  "The hold expired or was cancelled. Your items may still be in your cart — please try again.":
    "La reserva temporal venció o se canceló. Es posible que sus artículos sigan en el carrito; por favor, intente de nuevo.",
  "Checkout cancelled": "Pago cancelado",
  "No payment was taken. Your items are still in your cart, so you can pick up right where you left off.":
    "No se hizo ningún cobro. Sus artículos siguen en el carrito, así que puede continuar donde se quedó.",
  "Return to checkout": "Volver a la reserva",

  // ─── About & FAQ ────────────────────────────────────────────────────────────
  "About & FAQ": "Nosotros y preguntas frecuentes",
  "Learn about Solimar Event Rentals and find answers to common questions about booking, delivery, payment, weather, and safety.":
    "Conozca Solimar Event Rentals y encuentre respuestas a preguntas comunes sobre reservas, entrega, pago, clima y seguridad.",
  "Party Rentals For Local Families and Events.": "Renta de artículos para fiestas de familias y eventos locales.",
  "Solimar Event Rentals is a family-owned business based in Naples, Florida. We provide tents, tables, chairs, inflatables, and other essentials for parties and events.":
    "Solimar Event Rentals es un negocio familiar de Naples, Florida. Rentamos carpas, mesas, sillas, inflables y otras cosas esenciales para fiestas y eventos.",
  "We serve Naples, Bonita Springs, and Marco Island. We handle delivery, setup, and pickup so you don't have to worry about the equipment.":
    "Servimos Naples, Bonita Springs y Marco Island. Nosotros nos encargamos de la entrega, la instalación y la recogida, para que usted no se preocupe por el equipo.",
  "Our focus is simple: reliable service, fair pricing, and making party planning a little easier.":
    "Nuestra meta es sencilla: un servicio confiable, precios justos y hacer un poco más fácil organizar su fiesta.",
  "Solimar Party Rentals setup": "Instalación de Solimar Party Rentals",
  "Questions & policies": "Preguntas y políticas",
  "Frequently Asked Questions": "Preguntas frecuentes",
  "Call us at": "Llámenos al",

  // FAQs (content.js)
  "Is a deposit required?": "¿Se necesita un depósito?",
  "Yes. We require {depositPct}% of your order to be paid upfront to secure your date.":
    "Sí. Pedimos que pague por adelantado el {depositPct}% de su pedido para asegurar su fecha.",
  "No. You can reserve your date online with nothing paid upfront and pay on delivery, or pay in full when you book.":
    "No. Puede reservar su fecha en línea sin pagar nada por adelantado y pagar al recibir, o pagar todo al reservar.",
  "What's your cancellation policy?": "¿Cuál es su política de cancelación?",
  "Bookings must be cancelled at least 3 days in advance to receive a full refund. Last-minute cancellations incur a {depositPct}% cancellation fee (the deposit).":
    "Las reservas se deben cancelar con al menos 3 días de anticipación para recibir el reembolso completo. Las cancelaciones de último momento tienen un cargo del {depositPct}% (el depósito).",
  "Bookings must be cancelled at least 3 days in advance to receive a full refund. Last-minute cancellations of prepaid orders incur a 15% cancellation fee. If you reserved without paying, please let us know as soon as possible if your plans change.":
    "Las reservas se deben cancelar con al menos 3 días de anticipación para recibir el reembolso completo. Las cancelaciones de último momento de pedidos pagados tienen un cargo del 15%. Si reservó sin pagar, avísenos lo antes posible si cambian sus planes.",
  "Is delivery included?": "¿La entrega está incluida?",
  "Delivery and setup are free within Naples. Elsewhere in Collier and Lee County, the delivery fee depends on distance and is shown at checkout before you book.":
    "La entrega y la instalación son gratis dentro de Naples. En el resto de los condados de Collier y Lee, el costo de entrega depende de la distancia y se muestra antes de que reserve.",
  "Is there a small-order fee?": "¿Hay un cargo por pedido pequeño?",
  "Orders under {smallOrderThreshold} in rentals include a {smallOrderFee} small-order fee, in addition to any delivery fee.":
    "Los pedidos de menos de {smallOrderThreshold} en rentas incluyen un cargo de {smallOrderFee} por pedido pequeño, además del costo de entrega si aplica.",
  "What time do you guys drop-off/deliver?": "¿A qué hora hacen las entregas?",
  "We will ask for your time preferences at checkout and then CALL you to confirm your actual delivery times.":
    "Al reservar le preguntamos qué horario prefiere y luego le LLAMAMOS para confirmar las horas de entrega.",
  "What is included with the waterslides?": "¿Qué incluyen los toboganes acuáticos?",
  "We provide a 150 ft extension cord and hose. Please make sure a power and water source is available within this distance before booking.":
    "Llevamos una extensión eléctrica y una manguera de 150 pies. Antes de reservar, asegúrese de tener un enchufe y una llave de agua a esa distancia.",
  "Do tents come with any lighting options?": "¿Las carpas pueden llevar iluminación?",
  "Please call us about that.": "Por favor, llámenos para preguntar.",
  "How long does setup take?": "¿Cuánto tarda la instalación?",
  "About 40 minutes for smaller orders and about 90 minutes for our biggest packages. We work to bring these times down after every delivery.":
    "Unos 40 minutos para pedidos pequeños y unos 90 minutos para los paquetes más grandes. Trabajamos para reducir estos tiempos en cada entrega.",
  "What do you accept for in-person payments?": "¿Qué formas de pago aceptan en persona?",
  "We prefer cash but also take credit cards, Zelle, and Apple Pay.":
    "Preferimos efectivo, pero también aceptamos tarjetas de crédito, Zelle y Apple Pay.",
  "How do I book a rental?": "¿Cómo reservo una renta?",
  "You can call or text us at 305-735-1242 to book — text is preferred. You can also book online.":
    "Puede llamarnos o enviarnos un mensaje al 305-735-1242 para reservar (preferimos mensajes de texto). También puede reservar en línea.",

  // ─── Privacy ────────────────────────────────────────────────────────────────
  "How Solimar Event Rentals collects and uses your information.":
    "Cómo Solimar Event Rentals recopila y usa su información.",
};

export default ES;
