# Task 2 batch 3 (T2-61…T2-76): topics reported by test takers in 2026 (Mar–Nov recalls) plus current trend topics
# (AI, data privacy, heritage). Wording is ours, in the standard IELTS question forms.
ITEMS = [
dict(id="T2-61", type="opinion", topic="urbanisation",
prompt="In many cities, open spaces are becoming scarce. Some people believe that planting trees in these spaces should be a higher priority than building more housing. To what extent do you agree or disagree?",
plan=["Position: partly agree — trees are essential, but housing shortages cannot be ignored; balance through planning.",
"Body 1 (trees matter): cooling, air quality, flood control, mental health; once land is built on it is lost for good.",
"Body 2 (housing matters too): rents rising, families pushed out; but build upwards on brownfield sites and include trees in new developments.",
"Conclusion: green space should not be sacrificed, but the choice is a false one if cities plan well."],
modelAnswer="""As cities grow, the remaining open land is fought over by developers who want to build homes and residents who want parks and trees. While I agree that urban trees deserve a high priority, I do not believe that housing should simply be pushed aside, because a well-planned city can provide both.

There are strong reasons to protect green space. Trees lower summer temperatures in streets that would otherwise trap heat, they absorb pollution and they help rainwater soak into the ground instead of flooding roads. There is also good evidence that people who live near parks are more physically active and suffer less stress. Crucially, open land that is built on is almost never returned to nature, so a decision to cover it with apartments is effectively permanent. For these reasons, the last green spaces in a crowded city should be treated as a valuable public asset rather than as empty plots waiting to be developed.

On the other hand, housing shortages cause real hardship. When there are too few homes, rents rise, young people cannot afford to live near their jobs and families are forced to move to distant suburbs, which in turn creates longer commutes and more traffic. Ignoring this problem in the name of greenery would mainly harm lower-income residents. However, the conflict can be reduced. Governments can encourage taller buildings on former industrial sites, convert empty offices into flats and require every new development to include trees and small parks.

In conclusion, I largely agree that trees should be a priority in the remaining open spaces of our cities, since their benefits are long-lasting and cannot easily be replaced. Nevertheless, housing needs must also be met, and the best solution is to build more intelligently rather than to choose between homes and nature."""),

dict(id="T2-62", type="opinion", topic="education",
prompt="Some people think that art subjects such as painting and drawing are as important for a child's development as other subjects, so art should be compulsory in high schools. To what extent do you agree or disagree?",
plan=["Position: agree that art is valuable; agree with compulsory art in early high school, with choice later.",
"Body 1: creativity, problem-solving, self-expression, wellbeing; useful in design, engineering, technology careers.",
"Body 2: counter-view — limited timetable, exam subjects; answer: one or two lessons a week is enough, optional in final years.",
"Conclusion: compulsory but limited."],
modelAnswer="""In many high schools, subjects such as mathematics, science and languages dominate the timetable, while art is treated as an optional extra. Some people argue that painting and drawing are just as important for young people's development and should therefore be compulsory. I largely agree with this view, although I believe some flexibility is needed in the final years of school.

Art develops abilities that other subjects often neglect. When students paint or draw, they must observe carefully, experiment with different solutions and accept that there is rarely a single correct answer. These skills are valuable far beyond the art room: designers, architects, engineers and software developers all rely on creativity and visual thinking. In addition, art gives teenagers a way to express feelings they may find difficult to put into words, and many students who struggle in academic subjects discover confidence through creative work. For this reason, removing art from the timetable may harm both personal development and future career prospects.

However, there is a practical argument against compulsory art. Older students face important examinations, and every hour spent on a subject they do not need may reduce the time available for university entrance requirements. Some students also have little interest in art and may gain little from being forced to take it. A reasonable compromise would be to make art compulsory for the first two or three years of high school, perhaps for one or two lessons a week, and then allow students to choose whether to continue it in their final years.

In conclusion, I agree that art is as important as many traditional subjects and should be compulsory in high schools. Nevertheless, a limited and flexible approach would allow students to benefit from art without sacrificing preparation for their examinations."""),

dict(id="T2-63", type="opinion", topic="media",
prompt="Many people say that they find advertisements either amusing or annoying, and believe that they are not influenced by them when they go shopping. To what extent do you agree or disagree?",
plan=["Position: disagree — people underestimate how much advertising affects them.",
"Body 1: influence is indirect: brand familiarity, emotional associations, repeated exposure; people choose a known brand without remembering the ad.",
"Body 2: targeted online ads and influencers feel like advice, not advertising; some resistance exists (price comparison, reviews), but limited.",
"Conclusion: ads work precisely because people think they are immune."],
modelAnswer="""Advertisements are everywhere, and many people react to them with amusement or irritation before quickly forgetting them. As a result, some consumers are convinced that their shopping decisions are entirely their own. I disagree with this belief, because advertising tends to influence people in ways they are not aware of.

The main reason is that advertising rarely works by persuading us directly. Instead, it makes a brand familiar and links it with positive emotions such as humour, success or happiness. When shoppers later stand in a supermarket choosing between two similar products, they often pick the one that feels familiar, without remembering that this familiarity came from dozens of advertisements. Even an annoying advertisement can achieve this, since its purpose is to make a name stick in the memory. If advertising truly had no effect, companies would not spend enormous sums on it every year.

Moreover, modern advertising is increasingly difficult to recognise. Online platforms collect data about users' interests and show them products at exactly the moment they are likely to buy. Social media influencers present products as personal recommendations, so followers may feel that they are receiving honest advice rather than watching a commercial. It is true that some consumers resist these techniques by comparing prices, reading independent reviews or using advertisement blockers. However, such careful behaviour is not typical of everyday shopping, which is often quick and based on habit.

In conclusion, although many people believe that they are immune to advertising, I think this confidence is largely mistaken. Advertising shapes our preferences quietly over time, and its effectiveness depends partly on the fact that people do not believe it is working."""),

dict(id="T2-64", type="two_part", topic="technology",
prompt="More and more people are now sharing personal information, such as their address, phone number and bank card details, online in order to do everyday tasks like banking and shopping. Is this a positive or negative development?",
plan=["Position: mainly positive, but with real risks that need protection.",
"Body 1 (positive): convenience, time saved, access for rural and disabled people, faster services, financial inclusion.",
"Body 2 (negative): fraud, data breaches, companies selling data; elderly people targeted; needs strong laws and user awareness.",
"Conclusion: positive overall if protected by regulation and education."],
modelAnswer="""In the past, paying a bill or opening a bank account usually required a visit to an office. Today, millions of people complete these tasks online, which means sharing personal details such as their address, phone number and card information with websites and apps. In my opinion, this is a largely positive development, although it brings risks that must be taken seriously.

The benefits are considerable. Online banking and shopping save a great deal of time, because tasks that once took a morning can be completed in minutes at any hour. This convenience is especially important for people in rural areas, who may live far from banks and shops, and for elderly or disabled people who find travelling difficult. In many developing countries, mobile payment services have also allowed people without traditional bank accounts to save money, receive wages and run small businesses. None of these services would be possible unless people were willing to share some personal information.

On the other hand, the dangers are real. Personal data can be stolen through hacking or data breaches, and criminals use stolen card details to commit fraud. Some companies also collect far more information than they need and sell it to advertisers, often without users fully understanding what they have agreed to. Elderly people and those who are less familiar with technology are particularly vulnerable to scams. These problems, however, are reasons to strengthen protection rather than to reject online services. Governments can require companies to store data securely and punish them when they fail, while banks and schools can teach people how to recognise fraud.

In conclusion, sharing personal information online is a positive trend overall because of the convenience and access it provides. Its risks can be greatly reduced through strong regulation and better public awareness."""),

dict(id="T2-65", type="discussion", topic="education",
prompt="Some people believe that small classes are essential for learning a foreign language well. Others think that the size of the class does not matter. Discuss both views and give your own opinion.",
plan=["View 1 (small classes): more speaking time, individual feedback, less anxiety.",
"View 2 (size doesn't matter): teacher quality, motivation, technology, self-study matter more; large classes can do pair work.",
"Opinion: small classes help, especially for speaking, but a good teacher and the learner's effort matter more.",
"Conclusion: restate."],
modelAnswer="""Language schools often advertise small classes as a key advantage, yet many people have learned foreign languages successfully in crowded classrooms. This essay will discuss whether class size really matters and explain why I believe it is important, though not the most important factor.

Those who favour small classes point out that speaking a language requires practice. In a class of eight students, each learner may speak for several minutes in every lesson and receive personal correction from the teacher. In a class of forty, the same student might say only a sentence or two. Small groups can also feel less intimidating, so shy learners are more willing to make mistakes and experiment with new language. In addition, the teacher can identify each student's weaknesses and adjust the lessons accordingly.

On the other hand, many people argue that class size is far less important than other factors. A skilled teacher can organise pair and group work so that everyone in a large class speaks regularly, while a poor teacher may waste the advantages of a small group. Students' motivation also plays a decisive role, since much language learning happens outside the classroom through reading, listening, conversation and practice apps. From this perspective, a large class with an excellent teacher and committed students will produce better results than a small class without these qualities.

In my view, small classes are a real advantage, particularly for developing speaking skills and confidence. However, I believe that the quality of teaching and the learner's own effort matter more. A large class is not an obstacle to learning if the teacher uses interactive methods and students practise independently.

In conclusion, both views have merit, but class size should be seen as one helpful factor rather than an essential condition for learning a language well."""),

dict(id="T2-66", type="opinion", topic="environment",
prompt="Some people think that an international organisation, rather than national governments, should be responsible for solving environmental problems. To what extent do you agree or disagree?",
plan=["Position: partly agree — global problems need an international body, but national governments must carry out the work.",
"Body 1: pollution and climate cross borders; free-rider problem; common rules, monitoring, funding for poor countries.",
"Body 2: international bodies lack enforcement power and local knowledge; laws, infrastructure and policing are national.",
"Conclusion: shared responsibility — international coordination, national action."],
modelAnswer="""Environmental problems such as climate change, ocean pollution and the loss of species are now among the most serious challenges facing the world. Some people believe that an international organisation should take responsibility for solving them instead of national governments. I agree that international leadership is necessary, but I do not think it can replace the role of individual countries.

There are good reasons for giving an international body a leading role. Many environmental problems do not respect borders: greenhouse gases released in one country warm the whole planet, and plastic dumped in one river may end up on beaches thousands of kilometres away. When each country acts alone, governments are tempted to do little and rely on others to make sacrifices. An international organisation could set common targets, monitor whether countries meet them and transfer money and technology to poorer nations that cannot afford clean energy. Without this kind of coordination, national efforts are likely to be uneven and insufficient.

However, an international organisation alone could not solve these problems. Such bodies usually have limited power to enforce their decisions, because countries are reluctant to give up control over their own laws and economies. More importantly, the practical work of protecting the environment, such as building public transport, regulating factories, protecting forests and managing waste, must be carried out by national and local governments who understand local conditions. An international agreement is worthless if governments do not turn it into national laws and enforce them.

In conclusion, I partly agree with the statement. An international organisation should be responsible for setting goals and coordinating action, but national governments must remain responsible for putting those goals into practice. Environmental problems can only be solved if both levels work together."""),

dict(id="T2-67", type="opinion", topic="family",
prompt="Some people believe that the best way to improve family life is for parents to attend parenting courses every year. To what extent do you agree or disagree?",
plan=["Position: disagree that it is the 'best' way or that it should be yearly; courses can help some parents.",
"Body 1 (benefits): practical advice on child development, discipline, screen time; support for new or struggling parents.",
"Body 2 (limits): time and cost, one-size-fits-all; family life depends more on time together, income, work hours, community support.",
"Conclusion: useful option, not the best solution."],
modelAnswer="""Raising children is one of the most demanding responsibilities in life, yet parents receive little formal preparation for it. Some people therefore suggest that parents should attend a parenting course every year as the best way of improving family life. Although such courses can be useful, I disagree that they are the best solution, and I doubt that annual attendance is necessary.

Parenting courses certainly have benefits. They can teach parents about the stages of child development, so that they understand why a toddler has tantrums or why a teenager wants more independence. They can also offer practical strategies for setting rules, managing screen time and resolving conflicts without shouting. For new parents, or for families facing particular difficulties, a course may provide valuable support and the reassurance that other parents experience similar problems.

However, I believe the quality of family life depends on other factors much more. Many parents work long hours and come home exhausted, leaving little time to talk, eat or play together. Financial stress, poor housing and a lack of affordable childcare can damage relationships far more than a lack of knowledge. A yearly course would not solve these problems, and it would add another demand on parents' limited time and money. Furthermore, families differ greatly in their cultures and circumstances, so general advice may not suit everyone. Policies such as flexible working hours, paid parental leave and community activities for families would probably do more to improve family life.

In conclusion, parenting courses can be helpful, particularly for parents who are struggling, but they should be available as an option rather than a yearly requirement. The best way to improve family life is to give parents more time and support to spend with their children."""),

dict(id="T2-68", type="opinion", topic="technology",
prompt="Some people believe that artificial intelligence (AI) will eventually replace teachers in the classroom. To what extent do you agree or disagree?",
plan=["Position: disagree — AI will change teaching but not replace teachers.",
"Body 1 (what AI can do): personalised practice, instant feedback, marking, tutoring at any time.",
"Body 2 (what teachers do): motivation, relationships, behaviour, social skills, judging what a child needs; AI errors and over-reliance.",
"Conclusion: AI as a tool, teachers as guides."],
modelAnswer="""Artificial intelligence can now answer questions, explain difficult concepts and mark written work in seconds. As a result, some people predict that teachers will eventually be replaced by machines. Although I believe AI will greatly change education, I disagree that it will replace teachers.

It is true that AI has impressive abilities. An AI tutor can adjust exercises to each student's level, provide immediate feedback and be available at any time of day, which a single teacher with thirty students cannot do. It can also reduce teachers' workload by marking quizzes and preparing materials. For students in remote areas without qualified teachers, AI tools may provide access to high-quality explanations that were previously unavailable. In these respects, AI will become an important part of learning.

However, teaching involves far more than delivering information. Teachers motivate students who have lost interest, notice when a child is unhappy or being bullied, and manage the behaviour of a whole class. They help young people develop social skills such as cooperation, discussion and respect for others, which are learned through human interaction. Moreover, AI systems still make mistakes and may present incorrect information with great confidence, so students need a knowledgeable adult to guide them and to teach them how to judge sources critically. There is also a risk that students who rely too heavily on AI will stop thinking for themselves, and teachers are needed to prevent this.

In conclusion, AI is likely to become a powerful tool in classrooms, helping with practice, feedback and administration. Nevertheless, the human aspects of teaching, such as motivation, care and the development of character, cannot be replaced by a machine. The teacher's role will change, but it will not disappear."""),

dict(id="T2-69", type="discussion", topic="arts",
prompt="Some people think that governments should spend money on the arts, such as music, theatre and painting. Others believe this money would be better spent on healthcare and education. Discuss both views and give your own opinion.",
plan=["View 1 (arts): culture and identity, tourism and jobs, wellbeing; markets alone won't support some art.",
"View 2 (health/education): basic needs first, limited budgets, measurable benefits.",
"Opinion: priority to health and education, but a small arts budget is justified because benefits overlap (wellbeing, schools).",
"Conclusion."],
modelAnswer="""Governments must decide how to divide limited budgets between many competing needs. Some people believe that public money should support music, theatre and painting, while others argue that it should be spent on more essential services such as hospitals and schools. This essay will discuss both views before explaining why I think a small but reliable arts budget is justified.

Supporters of arts funding argue that culture is an important part of national life. Museums, theatres and orchestras preserve a country's heritage and help citizens understand their history and identity. The arts also bring economic benefits, since cultural attractions draw tourists and create jobs in many related industries. In addition, research suggests that taking part in creative activities can improve mental wellbeing. Without public support, many valuable forms of art, such as traditional music or experimental theatre, would disappear because they cannot survive on ticket sales alone.

On the other hand, many people argue that healthcare and education should come first. In countries where hospitals lack equipment or classes are overcrowded, spending money on paintings or opera may seem difficult to justify. These services meet basic human needs, and their benefits, such as longer lives and higher literacy, are easier to measure. From this perspective, the arts should be funded by private donors and audiences rather than by taxpayers.

In my opinion, healthcare and education should receive the largest share of public spending, but a modest arts budget is still worthwhile. The arts represent only a small part of most national budgets, so cutting them would make little difference to hospitals and schools. Furthermore, the benefits often overlap: music and art lessons improve education, and creative activities support mental health.

In conclusion, both views are understandable, but I believe governments can and should support the arts while making essential services their main priority."""),

dict(id="T2-70", type="opinion", topic="culture",
prompt="In many cities, old buildings are being demolished and replaced with modern ones. Some people think that old buildings should be kept, even if this means that cities cannot meet modern needs. To what extent do you agree or disagree?",
plan=["Position: keep and reuse important old buildings; replace only those that are unsafe or of little value.",
"Body 1: history and identity, tourism, attractive streets; demolition wastes materials and energy.",
"Body 2: counter — housing needs, safety, energy efficiency; answer: renovate and convert, protect the best.",
"Conclusion."],
modelAnswer="""As cities grow and modernise, many historic buildings are being knocked down to make way for office towers and apartment blocks. While modern buildings are sometimes necessary, I believe that most old buildings of historical or architectural value should be kept and adapted rather than replaced.

Old buildings give a city its character and connect residents with their history. A street of traditional houses, temples or markets tells the story of how people lived in the past, and once these buildings are destroyed, that story is lost for ever. Historic areas are also valuable economically, because tourists travel to see them, supporting hotels, restaurants and shops. In addition, demolition is wasteful. Building something new requires large amounts of concrete, steel and energy, so renovating an existing building is often better for the environment than replacing it.

Those who support replacement make some valid points. Many old buildings are small, difficult to heat and may not be safe in earthquakes or fires. Growing cities also need more housing and office space, and modern buildings can provide far more of it on the same land. However, these problems can usually be solved without demolition. Old buildings can be strengthened, insulated and converted into homes, hotels, cafés or cultural centres, as many cities have done successfully. Where a building has little historical value or is beyond repair, replacing it is reasonable, but this should be the exception rather than the rule.

In conclusion, I believe that old buildings should generally be kept, because they preserve a city's identity, attract visitors and avoid unnecessary waste. Modern needs are best met by renovating historic buildings and building new ones on land where nothing valuable will be lost."""),

dict(id="T2-71", type="two_part", topic="education",
prompt="Some people think that studying ancient cultures and history at school is a waste of time in the modern world. Why do some people hold this view? What are the benefits of learning about ancient cultures?",
plan=["Why: focus on jobs, technology, exams; history seems irrelevant; information available online.",
"Benefits: understanding how societies change, roots of language, law, science; critical thinking with evidence; tolerance and identity.",
"Conclusion: valuable, but teach it in engaging, relevant ways."],
modelAnswer="""In an age of rapid technological change, some people question whether schools should still teach students about ancient civilisations. This essay will explain why this view has become common and then outline the benefits of studying ancient cultures.

There are several reasons why some people consider ancient history a waste of time. Many parents and students are focused on future employment, and subjects such as computing, science and business appear to offer more direct routes to well-paid jobs. School timetables are crowded, and examinations often reward these practical subjects more highly. In addition, ancient history can seem very distant from modern life: learning about pharaohs or Roman emperors does not obviously help someone use new technology or find work. Some people also argue that if anyone needs historical information, it can quickly be found on the internet.

However, learning about ancient cultures has significant benefits. Many features of modern life have ancient roots, including writing systems, mathematics, legal ideas, architecture and many words in modern languages. Understanding these origins helps students see that societies are not fixed but have developed over thousands of years. Studying ancient history also develops valuable skills, because students must interpret limited evidence, compare different sources and reach balanced conclusions, which are exactly the critical thinking skills needed to judge information online. Finally, learning about how different civilisations lived can encourage respect for other cultures and help young people understand their own national identity.

In conclusion, some people regard ancient history as irrelevant because they focus on employment and technology. Nevertheless, the subject offers important knowledge and skills, and it remains worth teaching, particularly if it is presented in ways that connect the past with the modern world."""),

dict(id="T2-72", type="adv_disadv", topic="work",
prompt="Many companies now use artificial intelligence (AI) tools to carry out tasks that were previously done by employees, such as answering customer questions and writing reports. Do the advantages of this outweigh the disadvantages?",
plan=["Advantages: speed, lower costs, 24-hour service, frees staff from repetitive tasks for more skilled work.",
"Disadvantages: job losses for some workers, errors, impersonal service, data privacy.",
"Opinion: advantages outweigh if companies retrain staff and keep human checks.",
"Conclusion."],
modelAnswer="""Artificial intelligence is spreading rapidly in the workplace. Chatbots now answer customer enquiries, and AI programs can draft reports, emails and summaries in seconds. In my opinion, the advantages of this development outweigh the disadvantages, provided that companies introduce these tools responsibly.

The benefits for businesses and customers are clear. AI tools work extremely quickly and are available twenty-four hours a day, so customers can receive answers to simple questions at any time without waiting in a queue. They also reduce costs, which may allow companies to lower prices or invest in new products. Perhaps most importantly, AI can take over repetitive and boring tasks, such as answering the same questions hundreds of times or formatting documents. This frees employees to concentrate on work that requires judgement, creativity and personal contact, which is usually more satisfying.

There are, however, real disadvantages. Some workers, particularly in customer service and administration, may lose their jobs, and not all of them will easily find new employment. AI systems can also make mistakes or produce inaccurate information, which may damage a company's reputation if no one checks the results. Many customers find automated service frustrating, especially when they have an unusual problem that a chatbot cannot understand. In addition, the use of AI raises concerns about how customers' personal data is stored and used.

In my view, these problems can be managed. Companies should retrain employees whose tasks are automated, keep human staff available for complex cases and ensure that important AI-generated work is checked by people. Governments should also set clear rules on data protection.

In conclusion, although the use of AI at work causes some job losses and risks, its benefits in efficiency and in freeing people from routine tasks are greater, as long as it is used with appropriate human oversight."""),

dict(id="T2-73", type="problem_solution", topic="health",
prompt="Many young people now spend several hours a day on their smartphones and social media. What problems does this cause, and what can be done to reduce them?",
plan=["Problems: sleep loss, anxiety and low self-esteem from comparison, less exercise and face-to-face time, poor concentration.",
"Solutions: parents set limits and model behaviour; schools phone rules and digital literacy; platforms design changes and age checks; governments regulate.",
"Conclusion: shared responsibility."],
modelAnswer="""Smartphones have become central to the lives of young people, who use them to communicate, study and entertain themselves. However, many teenagers now spend several hours a day on social media, and this can cause a range of problems. This essay will discuss these problems and suggest some practical solutions.

The first problem concerns physical health. Young people who use their phones late at night often sleep less, and the light from screens can make it harder to fall asleep. Time spent scrolling also replaces physical activity, which can contribute to weight gain. A second problem concerns mental health. Social media constantly shows carefully edited images of other people's lives, so teenagers may compare themselves unfavourably with others and develop anxiety or low self-esteem. Cyberbullying can make this worse. Finally, frequent notifications make it difficult to concentrate on schoolwork, and some young people spend less time talking to family and friends face to face.

Several measures could reduce these problems. Parents can agree on reasonable limits with their children, such as no phones at meal times or in the bedroom at night, and they can set a good example by limiting their own use. Schools can introduce rules about phone use during lessons and teach students how social media is designed to keep them scrolling, so that they can use it more consciously. Technology companies also have a responsibility: they could turn off features such as endless scrolling for younger users and check users' ages more effectively. Governments may need to regulate these platforms if companies fail to act.

In conclusion, excessive smartphone use can harm young people's sleep, health, concentration and wellbeing. Reducing these effects requires cooperation between families, schools, technology companies and governments."""),

dict(id="T2-74", type="two_part", topic="technology",
prompt="Nowadays many people rely on technology, such as navigation apps and calculators, for tasks they used to do themselves. Why is this happening? Is this a positive or negative development?",
plan=["Why: convenience, accuracy, smartphones always with us, busy lives.",
"Positive: saves time, fewer mistakes, frees mental effort for complex tasks.",
"Negative: loss of basic skills, dependence when technology fails.",
"Opinion: mainly positive, but keep basic skills through education.",
"Conclusion."],
modelAnswer="""Not long ago, people read paper maps, remembered phone numbers and did calculations in their heads. Today, most of these tasks are handled by smartphones and other devices. This essay will explain why this change has occurred and argue that it is mainly a positive development, although it carries some risks.

The main reason for this trend is convenience. Almost everyone now carries a smartphone, which combines a map, calculator, calendar and dictionary in a single device. Using these tools is usually faster and more accurate than doing the tasks ourselves: a navigation app can find the quickest route while taking traffic into account, which no paper map can do. In addition, people's lives have become busier, so they are happy to hand routine mental tasks over to technology and save their energy for other things.

In many ways, this is a positive development. Technology reduces errors in calculations and helps people travel confidently in unfamiliar places. By removing routine mental work, it allows people to focus on tasks that require creativity and judgement. Throughout history, people have used tools to extend their abilities, and few would argue that writing or printing made humans less intelligent.

Nevertheless, there are disadvantages. When people rely completely on devices, they may lose basic skills such as mental arithmetic or a sense of direction. This dependence becomes a serious problem when technology fails, for example when a phone's battery runs out in an unfamiliar city. To reduce this risk, schools should continue to teach basic skills, and individuals should occasionally practise them.

In conclusion, people increasingly rely on technology because it is convenient, fast and accurate. I believe this is largely positive, as long as people keep the basic skills needed when technology is not available."""),

dict(id="T2-75", type="problem_solution", topic="consumerism",
prompt="People today buy far more clothes than in the past, and many items are thrown away after being worn only a few times. What problems does this cause, and what solutions can you suggest?",
plan=["Problems: waste and landfill, pollution and water use in production, poor working conditions in factories, waste of money.",
"Solutions: companies (durable products, take-back/recycling), governments (producer responsibility rules, taxes), consumers (buy less, second-hand, repair).",
"Conclusion."],
modelAnswer="""Cheap fashion has made it possible for people to buy new clothes every week, and many garments are now discarded after being worn only a handful of times. This trend has serious consequences, but there are several ways in which it could be addressed.

The most obvious problem is waste. Huge quantities of clothing end up in landfill sites or are burned, and many garments are made from synthetic fibres that take hundreds of years to break down. The production of clothing also harms the environment. Growing cotton requires large amounts of water, dyeing fabrics can pollute rivers, and manufacturing and transporting clothes generates significant carbon emissions. In addition, the demand for very cheap clothing puts pressure on factories to keep costs low, which can lead to long hours, low wages and unsafe working conditions for garment workers in developing countries.

Several solutions could help. First, clothing companies should be encouraged to produce more durable garments and to offer take-back schemes, through which old clothes are collected for reuse or recycling. Governments could support this by making manufacturers responsible for the cost of disposing of the products they sell, and by introducing taxes or labelling rules that reveal the environmental impact of each item. Second, consumers can change their habits. Buying fewer but better-quality clothes, repairing damaged items and shopping in second-hand stores or online resale platforms can greatly extend the life of clothing. Schools and the media could also raise awareness of the true cost of cheap fashion.

In conclusion, the rapid consumption of clothing causes waste, pollution and the exploitation of workers. Tackling these problems will require action from companies, governments and individual shoppers working together."""),

dict(id="T2-76", type="adv_disadv", topic="urbanisation",
prompt="Some cities have banned private cars from their central areas, allowing only pedestrians, bicycles and public transport. Do the advantages of this policy outweigh the disadvantages?",
plan=["Advantages: cleaner air, less noise, safer streets, more space for people, local businesses benefit from foot traffic.",
"Disadvantages: problems for disabled/elderly, deliveries, residents; businesses fear losing customers; needs good public transport.",
"Opinion: advantages outweigh if exceptions and alternatives are provided.",
"Conclusion."],
modelAnswer="""A growing number of cities have closed their central areas to private cars, leaving the streets to pedestrians, cyclists and public transport. Although this policy creates some difficulties, I believe its advantages are greater than its disadvantages, especially when it is introduced carefully.

The benefits are significant. Without cars, city centres have much cleaner air and far less noise, which improves the health and quality of life of residents and workers. Streets also become safer, since the risk of serious accidents involving pedestrians and cyclists falls sharply. In addition, space that was used for traffic and parking can be turned into wider pavements, cycle lanes, trees and seating areas, making the centre a more pleasant place to spend time. Contrary to the fears of some shop owners, studies in several cities have found that pedestrian areas often attract more visitors, as people are more likely to stroll, browse and stop at cafés.

There are, however, some disadvantages. Elderly and disabled people may find it harder to reach the city centre if they cannot drive close to their destination. Businesses need deliveries, and residents living in the area may struggle to move heavy items. If public transport is slow or unreliable, banning cars can simply make the centre harder to reach, which may drive customers to out-of-town shopping centres instead.

These problems can be reduced through sensible planning. Cities can allow exceptions for disabled drivers, residents and deliveries at certain times, and they must invest in frequent, affordable public transport and park-and-ride services before the ban is introduced.

In conclusion, banning cars from city centres brings major benefits for health, safety and the urban environment. Provided that suitable alternatives and exceptions are in place, these advantages clearly outweigh the disadvantages."""),
]
