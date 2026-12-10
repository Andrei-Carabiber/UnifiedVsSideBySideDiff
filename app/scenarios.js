// Review scenarios for the diff-layout experiment.
//
// Every scenario exists in two equivalent versions: Python code (code track)
// and plain-language rules (text track). Line i of the code says the same
// thing as line i of the text, so both tracks see the same changes in the
// same positions.
//
// The scenarios deliberately vary in style so they do not all look alike:
// chains of early returns, a running value that gets adjusted, a lookup
// table, combined conditions, a maximum.
//
// Things kept constant across scenarios:
//   - 6 lines each: a heading plus five lines of rules
//   - changes only modify existing lines (no lines added or removed)
//   - the requested change is always implemented correctly
//   - an incorrect scenario has exactly one extra, unintended changed value
//
// Fields:
//   correct       true  = only the requested change was made (answer "Yes")
//                 false = there is an unintended change       (answer "No")
//   changedLines  number of lines that differ between before and after
//   unintended    what the extra change is (null when correct)
//   half          X or Y, used for counterbalancing: one half is shown as
//                 unified diff and the other as side-by-side, swapped between
//                 participant lists. Both halves have 4 correct and 4
//                 incorrect scenarios and the same total of changed lines.
//
// The app appends "Everything else must stay the same." to every request.

const SCENARIOS = [
  {
    id: "s01",
    topic: "Museum tickets",
    half: "X",
    request: "Raise the minimum age for the senior price from 65 to 67.",
    correct: true,
    changedLines: 1,
    unintended: null,
    code: {
      before: [
        "def ticket_price(age, member):",
        "    if member or age < 6: return 0",
        "    if age < 18: return 7",
        "    if age >= 65: return 9",
        "    if age < 26: return 11",
        "    return 14",
      ],
      after: [
        "def ticket_price(age, member):",
        "    if member or age < 6: return 0",
        "    if age < 18: return 7",
        "    if age >= 67: return 9",
        "    if age < 26: return 11",
        "    return 14",
      ],
    },
    text: {
      before: [
        "Museum ticket prices:",
        "Members and children younger than 6 enter for free.",
        "Otherwise, visitors younger than 18 pay CHF 7.",
        "Otherwise, visitors aged 65 or older pay CHF 9.",
        "Otherwise, visitors younger than 26 pay CHF 11.",
        "All other visitors pay CHF 14.",
      ],
      after: [
        "Museum ticket prices:",
        "Members and children younger than 6 enter for free.",
        "Otherwise, visitors younger than 18 pay CHF 7.",
        "Otherwise, visitors aged 67 or older pay CHF 9.",
        "Otherwise, visitors younger than 26 pay CHF 11.",
        "All other visitors pay CHF 14.",
      ],
    },
  },
  {
    id: "s02",
    topic: "Library late fees",
    half: "X",
    request: "Increase the daily rate for DVDs from CHF 2 to CHF 4.",
    correct: false,
    changedLines: 2,
    unintended: "The CHF 40 flat fee now applies after 20 days instead of 30.",
    code: {
      before: [
        "def late_fee(item, days):",
        "    rates = {\"dvd\": 2, \"game\": 3, \"book\": 1}",
        "    if days <= 0: return 0",
        "    if days > 30: return 40",
        "    if days <= 2: return 1",
        "    return rates[item] * days",
      ],
      after: [
        "def late_fee(item, days):",
        "    rates = {\"dvd\": 4, \"game\": 3, \"book\": 1}",
        "    if days <= 0: return 0",
        "    if days > 20: return 40",
        "    if days <= 2: return 1",
        "    return rates[item] * days",
      ],
    },
    text: {
      before: [
        "Library late fees:",
        "The daily rate is CHF 2 for DVDs, CHF 3 for games and CHF 1 for books.",
        "Items returned on time have no fee.",
        "Otherwise, items more than 30 days late have a flat fee of CHF 40.",
        "Otherwise, items up to 2 days late have a flat fee of CHF 1.",
        "All other items cost their daily rate for each day late.",
      ],
      after: [
        "Library late fees:",
        "The daily rate is CHF 4 for DVDs, CHF 3 for games and CHF 1 for books.",
        "Items returned on time have no fee.",
        "Otherwise, items more than 20 days late have a flat fee of CHF 40.",
        "Otherwise, items up to 2 days late have a flat fee of CHF 1.",
        "All other items cost their daily rate for each day late.",
      ],
    },
  },
  {
    id: "s03",
    topic: "Parking fees",
    half: "X",
    request:
      "Raise the price for stays of up to 1 hour from CHF 2 to CHF 3, and the maximum for the hourly fee from CHF 20 to CHF 25.",
    correct: true,
    changedLines: 2,
    unintended: null,
    code: {
      before: [
        "def parking_fee(hours, resident):",
        "    if resident: return 0",
        "    if hours <= 1: return 2",
        "    if hours > 24: return 60",
        "    fee = 3 * hours",
        "    return min(fee, 20)",
      ],
      after: [
        "def parking_fee(hours, resident):",
        "    if resident: return 0",
        "    if hours <= 1: return 3",
        "    if hours > 24: return 60",
        "    fee = 3 * hours",
        "    return min(fee, 25)",
      ],
    },
    text: {
      before: [
        "Parking fees:",
        "Residents park for free.",
        "Otherwise, stays of up to 1 hour cost CHF 2.",
        "Otherwise, stays longer than 24 hours cost CHF 60.",
        "Otherwise, the fee is CHF 3 per hour.",
        "This hourly fee is never more than CHF 20.",
      ],
      after: [
        "Parking fees:",
        "Residents park for free.",
        "Otherwise, stays of up to 1 hour cost CHF 3.",
        "Otherwise, stays longer than 24 hours cost CHF 60.",
        "Otherwise, the fee is CHF 3 per hour.",
        "This hourly fee is never more than CHF 25.",
      ],
    },
  },
  {
    id: "s04",
    topic: "Shipping costs",
    half: "X",
    request:
      "Lower the minimum order value for the CHF 4 shipping rate from CHF 50 to CHF 40.",
    correct: false,
    changedLines: 1,
    unintended: "The CHF 4 shipping rate became CHF 5.",
    code: {
      before: [
        "def shipping_cost(total, express):",
        "    if express: return 15",
        "    if total >= 100: return 0",
        "    if total >= 50: return 4",
        "    if total >= 20: return 6",
        "    return 9",
      ],
      after: [
        "def shipping_cost(total, express):",
        "    if express: return 15",
        "    if total >= 100: return 0",
        "    if total >= 40: return 5",
        "    if total >= 20: return 6",
        "    return 9",
      ],
    },
    text: {
      before: [
        "Shipping costs:",
        "Express orders cost CHF 15 to ship.",
        "Otherwise, orders of CHF 100 or more ship for free.",
        "Otherwise, orders of CHF 50 or more cost CHF 4 to ship.",
        "Otherwise, orders of CHF 20 or more cost CHF 6 to ship.",
        "All other orders cost CHF 9 to ship.",
      ],
      after: [
        "Shipping costs:",
        "Express orders cost CHF 15 to ship.",
        "Otherwise, orders of CHF 100 or more ship for free.",
        "Otherwise, orders of CHF 40 or more cost CHF 5 to ship.",
        "Otherwise, orders of CHF 20 or more cost CHF 6 to ship.",
        "All other orders cost CHF 9 to ship.",
      ],
    },
  },
  {
    id: "s05",
    topic: "Gym membership",
    half: "X",
    request: "Raise the discount for students from CHF 10 to CHF 13.",
    correct: true,
    changedLines: 1,
    unintended: null,
    code: {
      before: [
        "def monthly_fee(age, student):",
        "    fee = 60",
        "    if age < 26: fee -= 15",
        "    if student: fee -= 10",
        "    if age >= 65: fee -= 20",
        "    return fee",
      ],
      after: [
        "def monthly_fee(age, student):",
        "    fee = 60",
        "    if age < 26: fee -= 15",
        "    if student: fee -= 13",
        "    if age >= 65: fee -= 20",
        "    return fee",
      ],
    },
    text: {
      before: [
        "Gym monthly fees:",
        "The standard fee is CHF 60.",
        "Members younger than 26 get CHF 15 off.",
        "Students get CHF 10 off.",
        "Members aged 65 or older get CHF 20 off.",
        "All discounts that apply are subtracted from the standard fee.",
      ],
      after: [
        "Gym monthly fees:",
        "The standard fee is CHF 60.",
        "Members younger than 26 get CHF 15 off.",
        "Students get CHF 13 off.",
        "Members aged 65 or older get CHF 20 off.",
        "All discounts that apply are subtracted from the standard fee.",
      ],
    },
  },
  {
    id: "s06",
    topic: "Cinema tickets",
    half: "X",
    request: "Move the discount day from Tuesday to Monday.",
    correct: false,
    changedLines: 2,
    unintended: "The standard ticket price went from CHF 17 to CHF 18.",
    code: {
      before: [
        "def cinema_price(age, day):",
        "    if day == \"tuesday\": return 10",
        "    if age < 12: return 9",
        "    if age < 18 or age >= 65: return 12",
        "    if day == \"saturday\": return 19",
        "    return 17",
      ],
      after: [
        "def cinema_price(age, day):",
        "    if day == \"monday\": return 10",
        "    if age < 12: return 9",
        "    if age < 18 or age >= 65: return 12",
        "    if day == \"saturday\": return 19",
        "    return 18",
      ],
    },
    text: {
      before: [
        "Cinema ticket prices:",
        "On Tuesdays, all tickets cost CHF 10.",
        "Otherwise, children younger than 12 pay CHF 9.",
        "Otherwise, visitors younger than 18 or aged 65 or older pay CHF 12.",
        "Otherwise, tickets on Saturdays cost CHF 19.",
        "All other tickets cost CHF 17.",
      ],
      after: [
        "Cinema ticket prices:",
        "On Mondays, all tickets cost CHF 10.",
        "Otherwise, children younger than 12 pay CHF 9.",
        "Otherwise, visitors younger than 18 or aged 65 or older pay CHF 12.",
        "Otherwise, tickets on Saturdays cost CHF 19.",
        "All other tickets cost CHF 18.",
      ],
    },
  },
  {
    id: "s07",
    topic: "Swimming pool entry",
    half: "Y",
    request:
      "Raise the price for residents from CHF 6 to CHF 7, and the discount for visitors aged 65 or older from CHF 1 to CHF 2.",
    correct: true,
    changedLines: 2,
    unintended: null,
    code: {
      before: [
        "def pool_entry(age, resident):",
        "    if age < 4: return 0",
        "    price = 6 if resident else 9",
        "    if age < 16: price -= 3",
        "    if age >= 65: price -= 1",
        "    return price",
      ],
      after: [
        "def pool_entry(age, resident):",
        "    if age < 4: return 0",
        "    price = 7 if resident else 9",
        "    if age < 16: price -= 3",
        "    if age >= 65: price -= 2",
        "    return price",
      ],
    },
    text: {
      before: [
        "Swimming pool entry prices:",
        "Children younger than 4 enter for free.",
        "Otherwise, residents pay CHF 6 and non-residents pay CHF 9.",
        "Visitors younger than 16 get CHF 3 off.",
        "Visitors aged 65 or older get CHF 1 off.",
        "No other discounts apply.",
      ],
      after: [
        "Swimming pool entry prices:",
        "Children younger than 4 enter for free.",
        "Otherwise, residents pay CHF 7 and non-residents pay CHF 9.",
        "Visitors younger than 16 get CHF 3 off.",
        "Visitors aged 65 or older get CHF 2 off.",
        "No other discounts apply.",
      ],
    },
  },
  {
    id: "s08",
    topic: "Hotel cancellation",
    half: "X",
    request:
      "Lower the refund for cancelling at least 30 days before arrival from 90% to 80%, and the refund for cancelling at least 14 days before arrival from 50% to 40%.",
    correct: false,
    changedLines: 3,
    unintended: "The 25% refund now needs only 3 days notice instead of 7.",
    code: {
      before: [
        "def refund_percent(days_before, flexible):",
        "    if flexible and days_before >= 1: return 100",
        "    if days_before >= 30: return 90",
        "    if days_before >= 14: return 50",
        "    if days_before >= 7: return 25",
        "    return 0",
      ],
      after: [
        "def refund_percent(days_before, flexible):",
        "    if flexible and days_before >= 1: return 100",
        "    if days_before >= 30: return 80",
        "    if days_before >= 14: return 40",
        "    if days_before >= 3: return 25",
        "    return 0",
      ],
    },
    text: {
      before: [
        "Hotel cancellation refunds:",
        "Flexible bookings cancelled at least 1 day before arrival are refunded 100%.",
        "Otherwise, cancelling at least 30 days before arrival refunds 90%.",
        "Otherwise, cancelling at least 14 days before arrival refunds 50%.",
        "Otherwise, cancelling at least 7 days before arrival refunds 25%.",
        "All other cancellations refund 0%.",
      ],
      after: [
        "Hotel cancellation refunds:",
        "Flexible bookings cancelled at least 1 day before arrival are refunded 100%.",
        "Otherwise, cancelling at least 30 days before arrival refunds 80%.",
        "Otherwise, cancelling at least 14 days before arrival refunds 40%.",
        "Otherwise, cancelling at least 3 days before arrival refunds 25%.",
        "All other cancellations refund 0%.",
      ],
    },
  },
  {
    id: "s09",
    topic: "Café loyalty discounts",
    half: "Y",
    request: "Lower the points needed for the 20% discount from 500 to 400.",
    correct: true,
    changedLines: 1,
    unintended: null,
    code: {
      before: [
        "def discount_percent(points, staff):",
        "    if staff: return 50",
        "    if points >= 500: return 20",
        "    if points >= 200: return 10",
        "    if points >= 100: return 5",
        "    return 0",
      ],
      after: [
        "def discount_percent(points, staff):",
        "    if staff: return 50",
        "    if points >= 400: return 20",
        "    if points >= 200: return 10",
        "    if points >= 100: return 5",
        "    return 0",
      ],
    },
    text: {
      before: [
        "Café loyalty discounts:",
        "Staff get a 50% discount.",
        "Otherwise, customers with 500 or more points get a 20% discount.",
        "Otherwise, customers with 200 or more points get a 10% discount.",
        "Otherwise, customers with 100 or more points get a 5% discount.",
        "All other customers get a 0% discount.",
      ],
      after: [
        "Café loyalty discounts:",
        "Staff get a 50% discount.",
        "Otherwise, customers with 400 or more points get a 20% discount.",
        "Otherwise, customers with 200 or more points get a 10% discount.",
        "Otherwise, customers with 100 or more points get a 5% discount.",
        "All other customers get a 0% discount.",
      ],
    },
  },
  {
    id: "s10",
    topic: "Bike rental",
    half: "Y",
    request: "Raise the extra charge for electric bikes from CHF 10 to CHF 12.",
    correct: false,
    changedLines: 2,
    unintended: "Rentals of up to 1 hour went from CHF 5 to CHF 6.",
    code: {
      before: [
        "def rental_price(hours, electric):",
        "    if hours <= 1: return 5",
        "    price = 4 * hours",
        "    if hours > 8: price = 36",
        "    if electric: price += 10",
        "    return min(price, 45)",
      ],
      after: [
        "def rental_price(hours, electric):",
        "    if hours <= 1: return 6",
        "    price = 4 * hours",
        "    if hours > 8: price = 36",
        "    if electric: price += 12",
        "    return min(price, 45)",
      ],
    },
    text: {
      before: [
        "Bike rental prices:",
        "Rentals of up to 1 hour cost CHF 5.",
        "Longer rentals cost CHF 4 per hour.",
        "Rentals longer than 8 hours cost a flat CHF 36 instead.",
        "Electric bikes cost CHF 10 extra.",
        "The total price is never more than CHF 45.",
      ],
      after: [
        "Bike rental prices:",
        "Rentals of up to 1 hour cost CHF 6.",
        "Longer rentals cost CHF 4 per hour.",
        "Rentals longer than 8 hours cost a flat CHF 36 instead.",
        "Electric bikes cost CHF 12 extra.",
        "The total price is never more than CHF 45.",
      ],
    },
  },
  {
    id: "s11",
    topic: "Exam grading",
    half: "Y",
    request:
      "Lower the minimum score for grade A from 90 to 85, and the minimum score for grade C from 60 to 55.",
    correct: true,
    changedLines: 2,
    unintended: null,
    code: {
      before: [
        "def grade(score, attended):",
        "    if not attended: return \"F\"",
        "    if score >= 90: return \"A\"",
        "    if score >= 75: return \"B\"",
        "    if score >= 60: return \"C\"",
        "    return \"F\"",
      ],
      after: [
        "def grade(score, attended):",
        "    if not attended: return \"F\"",
        "    if score >= 85: return \"A\"",
        "    if score >= 75: return \"B\"",
        "    if score >= 55: return \"C\"",
        "    return \"F\"",
      ],
    },
    text: {
      before: [
        "Exam grading rules:",
        "Students who did not attend the exam get grade F.",
        "Otherwise, a score of 90 or more gets grade A.",
        "Otherwise, a score of 75 or more gets grade B.",
        "Otherwise, a score of 60 or more gets grade C.",
        "All other scores get grade F.",
      ],
      after: [
        "Exam grading rules:",
        "Students who did not attend the exam get grade F.",
        "Otherwise, a score of 85 or more gets grade A.",
        "Otherwise, a score of 75 or more gets grade B.",
        "Otherwise, a score of 55 or more gets grade C.",
        "All other scores get grade F.",
      ],
    },
  },
  {
    id: "s12",
    topic: "Airline luggage fees",
    half: "Y",
    request:
      "Raise the weight limit for the CHF 30 luggage fee from 23 kg to 25 kg.",
    correct: false,
    changedLines: 1,
    unintended: "The CHF 30 fee became CHF 35.",
    code: {
      before: [
        "def luggage_fee(weight, business):",
        "    if business or weight <= 8: return 0",
        "    if weight <= 23: return 30",
        "    if weight <= 32: return 60",
        "    if weight <= 40: return 100",
        "    return 150",
      ],
      after: [
        "def luggage_fee(weight, business):",
        "    if business or weight <= 8: return 0",
        "    if weight <= 25: return 35",
        "    if weight <= 32: return 60",
        "    if weight <= 40: return 100",
        "    return 150",
      ],
    },
    text: {
      before: [
        "Airline luggage fees:",
        "Business class bags and bags of up to 8 kg are free.",
        "Otherwise, bags of up to 23 kg cost CHF 30.",
        "Otherwise, bags of up to 32 kg cost CHF 60.",
        "Otherwise, bags of up to 40 kg cost CHF 100.",
        "All other bags cost CHF 150.",
      ],
      after: [
        "Airline luggage fees:",
        "Business class bags and bags of up to 8 kg are free.",
        "Otherwise, bags of up to 25 kg cost CHF 35.",
        "Otherwise, bags of up to 32 kg cost CHF 60.",
        "Otherwise, bags of up to 40 kg cost CHF 100.",
        "All other bags cost CHF 150.",
      ],
    },
  },
  {
    id: "s13",
    topic: "Conference registration",
    half: "X",
    request:
      "Raise the three regular fees by CHF 20 each: from CHF 200 to 220, from CHF 250 to 270, and from CHF 320 to 340.",
    correct: true,
    changedLines: 3,
    unintended: null,
    code: {
      before: [
        "def registration_fee(days_early, role):",
        "    if role == \"speaker\": return 0",
        "    if role == \"student\": return 80",
        "    if days_early >= 60: return 200",
        "    if days_early >= 30: return 250",
        "    return 320",
      ],
      after: [
        "def registration_fee(days_early, role):",
        "    if role == \"speaker\": return 0",
        "    if role == \"student\": return 80",
        "    if days_early >= 60: return 220",
        "    if days_early >= 30: return 270",
        "    return 340",
      ],
    },
    text: {
      before: [
        "Conference registration fees:",
        "Speakers register for free.",
        "Otherwise, students pay CHF 80.",
        "Otherwise, registering at least 60 days early costs CHF 200.",
        "Otherwise, registering at least 30 days early costs CHF 250.",
        "All other registrations cost CHF 320.",
      ],
      after: [
        "Conference registration fees:",
        "Speakers register for free.",
        "Otherwise, students pay CHF 80.",
        "Otherwise, registering at least 60 days early costs CHF 220.",
        "Otherwise, registering at least 30 days early costs CHF 270.",
        "All other registrations cost CHF 340.",
      ],
    },
  },
  {
    id: "s14",
    topic: "Mobile plans",
    half: "Y",
    request:
      "Raise the price of plans with more than 5 GB of data from CHF 30 to CHF 32.",
    correct: false,
    changedLines: 2,
    unintended: "The CHF 40 price now starts above 15 GB instead of 20 GB.",
    code: {
      before: [
        "def monthly_price(data_gb, age):",
        "    price = 20",
        "    if data_gb > 5: price = 30",
        "    if data_gb > 20: price = 40",
        "    if age < 18: price -= 5",
        "    return price",
      ],
      after: [
        "def monthly_price(data_gb, age):",
        "    price = 20",
        "    if data_gb > 5: price = 32",
        "    if data_gb > 15: price = 40",
        "    if age < 18: price -= 5",
        "    return price",
      ],
    },
    text: {
      before: [
        "Mobile plan prices per month:",
        "The basic plan costs CHF 20.",
        "Plans with more than 5 GB of data cost CHF 30 instead.",
        "Plans with more than 20 GB of data cost CHF 40 instead.",
        "Customers younger than 18 get CHF 5 off.",
        "No other discounts apply.",
      ],
      after: [
        "Mobile plan prices per month:",
        "The basic plan costs CHF 20.",
        "Plans with more than 5 GB of data cost CHF 32 instead.",
        "Plans with more than 15 GB of data cost CHF 40 instead.",
        "Customers younger than 18 get CHF 5 off.",
        "No other discounts apply.",
      ],
    },
  },
  {
    id: "s15",
    topic: "Train day pass",
    half: "Y",
    request:
      "Raise the age limit for free travel from 6 to 7, and the price for travellers aged 65 or older from CHF 39 to CHF 42.",
    correct: true,
    changedLines: 2,
    unintended: null,
    code: {
      before: [
        "def day_pass(age, first_class):",
        "    if age < 6: return 0",
        "    if age < 16: return 19",
        "    if first_class: return 88",
        "    if age >= 65: return 39",
        "    return 52",
      ],
      after: [
        "def day_pass(age, first_class):",
        "    if age < 7: return 0",
        "    if age < 16: return 19",
        "    if first_class: return 88",
        "    if age >= 65: return 42",
        "    return 52",
      ],
    },
    text: {
      before: [
        "Train day pass prices:",
        "Children younger than 6 travel for free.",
        "Otherwise, travellers younger than 16 pay CHF 19.",
        "Otherwise, first class passes cost CHF 88.",
        "Otherwise, travellers aged 65 or older pay CHF 39.",
        "All other travellers pay CHF 52.",
      ],
      after: [
        "Train day pass prices:",
        "Children younger than 7 travel for free.",
        "Otherwise, travellers younger than 16 pay CHF 19.",
        "Otherwise, first class passes cost CHF 88.",
        "Otherwise, travellers aged 65 or older pay CHF 42.",
        "All other travellers pay CHF 52.",
      ],
    },
  },
  {
    id: "s16",
    topic: "Vacation days",
    half: "Y",
    request:
      "Raise the extra days for employees with 10 or more years of service from 2 to 3, and for employees aged 50 or older from 2 to 3.",
    correct: false,
    changedLines: 3,
    unintended: "The maximum went from 30 to 31 days.",
    code: {
      before: [
        "def vacation_days(years, age):",
        "    days = 25",
        "    if age < 20: days += 5",
        "    if years >= 10: days += 2",
        "    if age >= 50: days += 2",
        "    return min(days, 30)",
      ],
      after: [
        "def vacation_days(years, age):",
        "    days = 25",
        "    if age < 20: days += 5",
        "    if years >= 10: days += 3",
        "    if age >= 50: days += 3",
        "    return min(days, 31)",
      ],
    },
    text: {
      before: [
        "Vacation day rules:",
        "Every employee gets 25 days.",
        "Employees younger than 20 get 5 extra days.",
        "Employees with 10 or more years of service get 2 extra days.",
        "Employees aged 50 or older get 2 extra days.",
        "Nobody gets more than 30 days in total.",
      ],
      after: [
        "Vacation day rules:",
        "Every employee gets 25 days.",
        "Employees younger than 20 get 5 extra days.",
        "Employees with 10 or more years of service get 3 extra days.",
        "Employees aged 50 or older get 3 extra days.",
        "Nobody gets more than 31 days in total.",
      ],
    },
  },
];

// Practice scenarios, shown before the measured tasks with feedback.
// They are not part of the analysis.
const PRACTICE = [
  {
    id: "p01",
    topic: "Bus fares",
    request: "Raise the age limit for the child fare from 12 to 14.",
    correct: false,
    changedLines: 2,
    unintended: "The student fare went from CHF 8 to CHF 9.",
    code: {
      before: [
        "def bus_fare(age, student):",
        "    if age < 6: return 0",
        "    if age < 12: return 5",
        "    if student: return 8",
        "    if age >= 65: return 7",
        "    return 10",
      ],
      after: [
        "def bus_fare(age, student):",
        "    if age < 6: return 0",
        "    if age < 14: return 5",
        "    if student: return 9",
        "    if age >= 65: return 7",
        "    return 10",
      ],
    },
    text: {
      before: [
        "Bus fares:",
        "Children younger than 6 travel for free.",
        "Otherwise, passengers younger than 12 pay CHF 5.",
        "Otherwise, students pay CHF 8.",
        "Otherwise, passengers aged 65 or older pay CHF 7.",
        "All other passengers pay CHF 10.",
      ],
      after: [
        "Bus fares:",
        "Children younger than 6 travel for free.",
        "Otherwise, passengers younger than 14 pay CHF 5.",
        "Otherwise, students pay CHF 9.",
        "Otherwise, passengers aged 65 or older pay CHF 7.",
        "All other passengers pay CHF 10.",
      ],
    },
  },
  {
    id: "p02",
    topic: "Zoo entry",
    request: "Lower the group size needed for the group discount from 10 to 8.",
    correct: true,
    changedLines: 1,
    unintended: null,
    code: {
      before: [
        "def zoo_entry(age, group_size):",
        "    if age < 3: return 0",
        "    price = 24",
        "    if age < 16: price = 14",
        "    if group_size >= 10: price -= 4",
        "    return price",
      ],
      after: [
        "def zoo_entry(age, group_size):",
        "    if age < 3: return 0",
        "    price = 24",
        "    if age < 16: price = 14",
        "    if group_size >= 8: price -= 4",
        "    return price",
      ],
    },
    text: {
      before: [
        "Zoo entry prices:",
        "Children younger than 3 enter for free.",
        "Otherwise, the standard price is CHF 24.",
        "Visitors younger than 16 pay CHF 14 instead.",
        "Visitors in groups of 10 or more get CHF 4 off.",
        "No other discounts apply.",
      ],
      after: [
        "Zoo entry prices:",
        "Children younger than 3 enter for free.",
        "Otherwise, the standard price is CHF 24.",
        "Visitors younger than 16 pay CHF 14 instead.",
        "Visitors in groups of 8 or more get CHF 4 off.",
        "No other discounts apply.",
      ],
    },
  },
];

// Lets the same file be loaded by Node for tests.
if (typeof module !== "undefined") {
  module.exports = { SCENARIOS, PRACTICE };
}
