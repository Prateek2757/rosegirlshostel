import { site } from "@/lib/data/site";

export type Faq = { question: string; answer: string };

export const faqs: Faq[] = [
  {
    question: "How do I choose the best girls hostel in Kathmandu for me?",
    answer:
      "Compare the total monthly cost, your actual journey to college, room and bathroom sharing, meals, study space and entry arrangements. Visit your shortlisted hostels with a parent or guardian and confirm the current written terms. You can arrange a visit to Rose Girls Hostel in Mid Baneshwor before deciding.",
  },
  {
    question: "Where is Rose Girls Hostel in Kathmandu?",
    answer:
      `Rose Girls Hostel is on Devkota Sadak, Mid Baneshwor, Kathmandu. Our exact map pin is ${site.address.lat.toFixed(6)}, ${site.address.lng.toFixed(6)} (Plus Code ${site.address.plusCode}). Before travelling, message ${site.whatsapp.slice(3)} on WhatsApp to arrange your viewing time.`,
  },
  {
    question: "What is the monthly fee for Rose Girls Hostel?",
    answer:
      "Contact Rose on WhatsApp at 9824068785 for the current fee per person and available room options. Ask for a breakdown of the monthly fee, deposit, admission charge, included meals and any additional charges. Confirm the amount and deposit refund terms before making a payment.",
  },
  {
    question: "Which meals and facilities are included in the fee?",
    answer:
      "Ask for the current meal plan, serving times and inclusions for your chosen room. Confirm Wi-Fi, laundry, hot-water times, bathroom sharing and the study arrangement separately. Discuss vegetarian meals, allergies and early classes before booking so the owner can confirm what is possible.",
  },
  {
    question: "Can parents and students visit the hostel before booking?",
    answer:
      "Contact Rose on WhatsApp to arrange a viewing with your family. Share your preferred day, time, college and intended move-in date. Please wait for appointment confirmation before travelling, and ask to see the actual room and bathroom you would use.",
  },
  {
    question: "How do I check the route from Rose to my college?",
    answer:
      "Tell us the name of your college and the building or gate you use. Check the route from the hostel entrance to that gate and try the journey before choosing a room. The location section labels map distances as straight-line estimates; they are not verified walking distances or times.",
  },
  {
    question: "What safety, visitor and entry arrangements should I check?",
    answer:
      "During your visit, ask who is available during the day and at night, how the entrance is managed, where visitors may go and how late classes are handled. Ask the owner to explain the actual security arrangements and emergency contact procedure rather than relying on a general safety claim.",
  },
  {
    question: "Can I confirm availability and the minimum stay on WhatsApp?",
    answer:
      "Yes. Send your intended move-in date, room preference and expected length of stay to 9824068785. Ask for current availability, the minimum stay, notice period and reservation terms. Sending an enquiry does not reserve a bed; wait for the owner's confirmation.",
  },
];
