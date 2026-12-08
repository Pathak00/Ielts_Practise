# Speaking topics reported by test takers for September–December 2026 (ieltsactualtests.com, ielts9.io recall lists).
# Titles follow the reports; bullets and Part 3 questions are written in the standard IELTS form.
# Run: python scripts/speaking-src/sep_dec_2026.py  (appends anything not already present)
import json, pathlib
root = pathlib.Path(__file__).resolve().parents[2] / "content"

P1 = [
 ("Advertisements", ["Do you often notice advertisements?", "What kind of advertisements do you like?", "Have you ever bought something because of an advertisement?", "Are there too many advertisements online these days?"]),
 ("Being tidy", ["Are you a tidy person?", "Is your room usually tidy?", "Were you tidy when you were a child?", "Do you think it's important to be tidy at work?"]),
 ("Headphones", ["Do you use headphones?", "What do you usually listen to with headphones?", "Do you prefer big headphones or small earphones?", "Is it rude to wear headphones when you are with other people?"]),
 ("Jokes and comedy", ["Do you like telling jokes?", "Do you enjoy watching comedy shows or films?", "Do your friends often make you laugh?", "Is it easy to understand jokes in a foreign language?"]),
 ("Trying new things", ["Do you like trying new things?", "What new thing have you tried recently?", "Is there anything new you would like to try in the future?", "Were you more willing to try new things when you were younger?"]),
 ("Letters and emails", ["Do you write letters or emails more often?", "When did you last write a letter by hand?", "Do you prefer to receive a letter or a message?", "Do you think people will still write letters in the future?"]),
 ("Politeness", ["Are people in your country generally polite?", "Who taught you to be polite?", "How do people show politeness in your culture?", "Is it important for children to learn good manners?"]),
 ("Remembering names", ["Are you good at remembering names?", "How do you try to remember people's names?", "Have you ever forgotten someone's name? What happened?", "Is it rude to forget someone's name?"]),
 ("Rubbish and recycling", ["Do you recycle things at home?", "What kinds of things do you throw away most often?", "Is recycling common where you live?", "What could be done to reduce rubbish in your area?"]),
 ("Science", ["Did you like science subjects at school?", "Which science subject do you find most interesting?", "Do you watch science programmes or read about science?", "How has science changed your daily life?"]),
 ("Secondary school", ["Where did you go to secondary school?", "What did you enjoy most about secondary school?", "Did you have a favourite teacher there?", "Is there anything you would change about your secondary school?"]),
 ("Shoes", ["Do you like buying shoes?", "What kind of shoes do you usually wear?", "Do you prefer comfortable shoes or fashionable ones?", "Have you ever bought shoes online?"]),
 ("Singing", ["Do you like singing?", "Did you sing when you were a child?", "Do people in your country sing at celebrations?", "Would you like to learn to sing better?"]),
 ("Space and space travel", ["Are you interested in space?", "Did you learn about space at school?", "Would you like to travel into space one day?", "Do you think space exploration is worth the money?"]),
 ("Tiredness", ["When do you usually feel tired?", "What do you do when you feel tired?", "Do you think students today are more tired than in the past?", "Do you ever take a nap during the day?"]),
 ("Wearing a watch", ["Do you wear a watch?", "Have you ever received a watch as a gift?", "Why do some people still wear watches when phones show the time?", "Do you think watches are more of a fashion item now?"]),
 ("Websites", ["Which websites do you visit most often?", "What makes a website easy to use?", "Have you ever had a problem with a website?", "Do you prefer using websites or apps?"]),
 ("Losing things", ["Do you often lose things?", "What was the last thing you lost?", "What do you do to avoid losing things?", "Have you ever found something that someone else lost?"]),
 ("Punctuality", ["Are you usually on time?", "How do you feel when other people are late?", "Is punctuality important in your culture?", "What do you do if you know you are going to be late?"]),
 ("Collecting things", ["Do you collect anything?", "Did you collect anything when you were a child?", "Why do you think people like collecting things?", "Are there any collections you would like to see in a museum?"]),
 ("Computers and tablets", ["Do you use a computer or a tablet more often?", "What do you mainly use it for?", "When did you first start using a computer?", "Do you think children should use tablets at school?"]),
 ("Fruit and vegetables", ["Do you eat a lot of fruit and vegetables?", "What is your favourite fruit?", "Did you like vegetables when you were a child?", "Is it easy to buy fresh fruit and vegetables where you live?"]),
 ("Cars", ["Do you have a car?", "Do you like travelling by car?", "Are cars expensive to own in your country?", "Do you think people will use cars less in the future?"]),
]

CC = [
 ("people", "Describe a person you met only once and would like to know better.", ["who this person is", "where and when you met them", "what you talked about"], "and explain why you would like to know this person better.",
  ["How do people usually make new friends in your country?", "Is it easier to make friends as a child or as an adult?", "Do you think first impressions are reliable?", "How has social media changed the way people make friends?"]),
 ("people", "Describe a person much older than you whom you admire.", ["who this person is", "how you know them", "what this person does"], "and explain why you admire them.",
  ["What can young people learn from older people?", "How are older people treated in your country?", "Do young and old people have different values?", "Should older people continue working after retirement age?"]),
 ("places", "Describe a city you have visited that you would like to visit again.", ["which city it is", "when you went there and who with", "what you did there"], "and explain why you would like to visit it again.",
  ["What makes a city attractive to tourists?", "How does tourism affect local people?", "Do you think cities are becoming too similar to each other?", "Is it better to visit many places or to visit one place several times?"]),
 ("events", "Describe a time when you had to change a plan.", ["what the plan was", "why you had to change it", "what you did instead"], "and explain how you felt about the change.",
  ["Do you think it is important to make plans?", "Why do some people find it hard to change their plans?", "Is it better to plan a holiday or be spontaneous?", "How do companies prepare for unexpected changes?"]),
 ("people", "Describe a person you know who is good at making things by hand.", ["who this person is", "what they make", "how they learned to make these things"], "and explain how you feel about this person's skill.",
  ["Why do some people enjoy making things by hand?", "Are handmade products better than factory-made ones?", "Should schools teach practical skills like woodwork and sewing?", "Will traditional crafts disappear in the future?"]),
 ("media", "Describe a film you watched but did not like.", ["what the film was", "when and where you watched it", "what it was about"], "and explain why you did not like it.",
  ["What makes a film successful?", "Do you trust film reviews?", "Why do some people prefer watching films at home rather than in a cinema?", "Should governments support the national film industry?"]),
 ("people", "Describe a happy person you know.", ["who this person is", "how you know them", "what they are like"], "and explain why you think this person is happy.",
  ["What makes people happy?", "Is money important for happiness?", "Are people today happier than in the past?", "Can people learn to be happier?"]),
 ("places", "Describe a noisy place you have been to.", ["where it was", "when you went there", "why it was noisy"], "and explain how you felt about the noise.",
  ["What are the main sources of noise in cities?", "How does noise affect people's health?", "Should there be laws to control noise?", "Do young people and old people react differently to noise?"]),
 ("events", "Describe a party you went to after a special event.", ["what the special event was", "where the party was held", "who was there"], "and explain how you felt at the party.",
  ["Why do people celebrate special events?", "Are celebrations becoming more expensive?", "Do you prefer big parties or small gatherings?", "How have celebrations changed in your country?"]),
 ("people", "Describe a person who taught you a new skill when you were a child.", ["who this person was", "what skill they taught you", "how they taught you"], "and explain how this skill has been useful to you.",
  ["What skills should children learn at a young age?", "Should parents or schools teach practical skills?", "Is it easier for children or adults to learn new skills?", "How has technology changed the way people learn skills?"]),
 ("people", "Describe a person you know who runs a successful business.", ["who this person is", "what the business is", "how they started it"], "and explain why you think the business is successful.",
  ["What qualities does a successful businessperson need?", "Why do some young people want to start their own business?", "What are the risks of running a small business?", "Should schools teach students how to start a business?"]),
 ("people", "Describe a person you know who is good at learning languages.", ["who this person is", "which languages they speak", "how they learned them"], "and explain why you think they are good at learning languages.",
  ["Why do people learn foreign languages?", "What is the best age to start learning a language?", "Will translation technology make language learning unnecessary?", "Which languages will be most important in the future?"]),
 ("people", "Describe a person you know who likes learning about history.", ["who this person is", "what kind of history they like", "how they learn about it"], "and explain why you think they are interested in history.",
  ["Why is it important to learn about history?", "How do young people learn about history today?", "Should old buildings be preserved?", "Do museums help people understand history?"]),
 ("people", "Describe a person you know who really likes taking photos.", ["who this person is", "what they like to photograph", "how they take their photos"], "and explain why you think they enjoy taking photos.",
  ["Why do people take so many photos today?", "Do people take photos to remember or to share?", "Is professional photography still a good career?", "Should there be rules about taking photos of other people?"]),
 ("places", "Describe a home you visited that you liked but would not want to live in.", ["whose home it was", "where it was", "what it was like"], "and explain why you would not want to live there.",
  ["What kind of homes do people in your country prefer?", "Is it better to rent or buy a home?", "How have homes changed over the last few decades?", "Why do young people find it hard to buy a home?"]),
 ("places", "Describe a place where you felt bored.", ["where it was", "when you went there", "why you went there"], "and explain why you felt bored there.",
  ["Why do people get bored?", "Is boredom always a bad thing?", "Do children get bored more easily than adults?", "How has technology changed the way people deal with boredom?"]),
 ("travel", "Describe a short journey you often make but do not enjoy.", ["where you go", "how you travel", "how often you make this journey"], "and explain why you do not enjoy it.",
  ["What are the main transport problems in your city?", "Should public transport be free?", "How could commuting be made more pleasant?", "Will more people work from home in the future?"]),
 ("people", "Describe a sportsperson who did very well at a sports event.", ["who this person is", "what the event was", "what they achieved"], "and explain how you felt about their success.",
  ["Why do people admire famous athletes?", "Are top athletes paid too much?", "Should children be encouraged to take part in competitive sport?", "What are the benefits of hosting a major sports event?"]),
 ("media", "Describe a story you like that has animals in it.", ["what the story is", "where you heard or read it", "what happens in it"], "and explain why you like this story.",
  ["Why do children's stories often have animals in them?", "What can children learn from stories?", "Do people read fewer stories than in the past?", "Should zoos exist?"]),
 ("places", "Describe a tall building that you like or dislike.", ["where it is", "what it looks like", "what it is used for"], "and explain why you like or dislike it.",
  ["Why are cities building more tall buildings?", "What are the disadvantages of living in a tall building?", "Should historic buildings be replaced with modern ones?", "What makes a building beautiful?"]),
 ("events", "Describe a time when you changed your opinion about something important.", ["what your original opinion was", "what made you change it", "what your opinion is now"], "and explain how you felt about changing your opinion.",
  ["Why do people change their opinions?", "Is it a sign of weakness to change your mind?", "How much do the media influence people's opinions?", "Do older people find it harder to change their opinions?"]),
 ("events", "Describe a time when you had to get up very early.", ["when it was", "why you had to get up early", "what you did"], "and explain how you felt that day.",
  ["Are you a morning person or an evening person?", "Why do some jobs require people to start very early?", "Should schools start later in the day?", "How important is sleep for students?"]),
 ("events", "Describe a time when you listened to a talk that was not very interesting.", ["what the talk was about", "who gave it", "why you had to listen to it"], "and explain why you found it uninteresting.",
  ["What makes a talk or presentation interesting?", "Are lectures still a good way to teach students?", "Why are some people afraid of public speaking?", "Should public speaking be taught at school?"]),
 ("events", "Describe a time when you received very good service in a shop.", ["which shop it was", "what you bought", "what the staff did"], "and explain why you think the service was so good.",
  ["What makes good customer service?", "Is customer service better in small shops or big shops?", "Will online shopping replace shops?", "Should customers complain when they receive bad service?"]),
 ("goals", "Describe a time when you saved money for something special.", ["what you wanted to buy", "how long you saved for it", "how you saved the money"], "and explain how you felt when you bought it.",
  ["Should children receive pocket money?", "Is it important to teach children to save money?", "Why do some people find it hard to save?", "Is it better to save money or to enjoy it now?"]),
 ("events", "Describe a live sports event that you watched.", ["what the event was", "where and when you watched it", "who you watched it with"], "and explain how you felt while watching it.",
  ["Why do people enjoy watching sports live?", "Are sports events too expensive to attend?", "How has television changed sport?", "Should governments spend money on sports facilities?"]),
 ("events", "Describe a time when you waited a long time for a reply to a message.", ["who you sent the message to", "what the message was about", "how long you waited"], "and explain how you felt while you were waiting.",
  ["Do people expect quick replies to messages nowadays?", "Is it rude not to reply to a message quickly?", "How has mobile technology changed communication?", "Do people communicate better now than in the past?"]),
 ("objects", "Describe a food that people in your country eat on special occasions.", ["what the food is", "when people eat it", "how it is made"], "and explain why it is eaten on special occasions.",
  ["How important is traditional food in your culture?", "Are young people still interested in traditional food?", "How has the food people eat changed in your country?", "Do you think fast food is a threat to local food culture?"]),
 ("people", "Describe a well-organised person you know.", ["who this person is", "how you know them", "what they organise"], "and explain why you think they are well organised.",
  ["Why are some people more organised than others?", "Is being organised important at work?", "Can people learn to be more organised?", "Do apps and technology help people organise their lives?"]),
 ("activities", "Describe a routine activity that you think is a waste of time.", ["what the activity is", "when you do it", "why you have to do it"], "and explain why you think it is a waste of time.",
  ["What daily activities waste the most time?", "How do people manage their time well?", "Is it good to have a daily routine?", "Has technology given people more free time?"]),
 ("events", "Describe an enjoyable evening you spent with friends.", ["when it was", "where you went", "what you did"], "and explain why you enjoyed it.",
  ["Where do young people in your country like to meet friends?", "Is it important to have many friends?", "How have friendships changed with social media?", "Do people spend less time with friends as they get older?"]),
 ("media", "Describe an exciting book you have read.", ["what the book was", "when you read it", "what it was about"], "and explain why you found it exciting.",
  ["Do young people read as much as in the past?", "Are e-books better than printed books?", "Should parents read to their children?", "Will libraries still be needed in the future?"]),
 ("media", "Describe an interesting video you watched on the internet.", ["what the video was about", "where you found it", "when you watched it"], "and explain why you found it interesting.",
  ["Why are online videos so popular?", "Can people learn useful things from online videos?", "Should there be more control over online content?", "Will online videos replace television?"]),
 ("media", "Describe an interview you watched or read with a famous person.", ["who the famous person was", "where you saw or read the interview", "what they talked about"], "and explain what you thought of the interview.",
  ["Why are people interested in the lives of famous people?", "Do celebrities have a responsibility to set a good example?", "Should famous people have a private life?", "How do the media influence how we see famous people?"]),
 ("media", "Describe a piece of local news that interested people in your area.", ["what the news was", "how you heard about it", "how people reacted"], "and explain why people were interested in it.",
  ["Why do people follow the news?", "Is local news more important than international news?", "Do you trust news on social media?", "How has the way people get news changed?"]),
 ("people", "Describe someone you know who has always wanted to work in medicine.", ["who this person is", "what job they want to do", "why they chose this career"], "and explain how you feel about their choice.",
  ["Why do people choose careers in medicine?", "Are doctors and nurses paid enough?", "Should medical treatment be free for everyone?", "What qualities does a good doctor need?"]),
 ("environment", "Describe a law that you think your country should have to protect the environment.", ["what the law would be", "how it would work", "who it would affect"], "and explain why you think it would help the environment.",
  ["Should individuals or governments be responsible for protecting the environment?", "Are environmental laws effective?", "Should companies pay for the pollution they cause?", "What environmental problems are most serious in your country?"]),
 ("events", "Describe a time when you lost something in a public place.", ["what you lost", "where you lost it", "what you did to find it"], "and explain how you felt about losing it.",
  ["Why do people lose things?", "Are people in your country honest about returning lost things?", "Is technology helping people to find lost items?", "What should public places do with lost property?"]),
]

def main():
    p1p = root / "speaking-part1.json"; ccp = root / "speaking-cuecards.json"
    p1 = json.loads(p1p.read_text(encoding="utf8")); cc = json.loads(ccp.read_text(encoding="utf8"))
    have = {x["topic"].lower() for x in p1}
    n = max(int(x["id"][3:]) for x in p1)
    for topic, qs in P1:
        if topic.lower() in have: continue
        n += 1; p1.append({"id": f"P1-{n:02d}", "topic": topic, "questions": qs})
    have = {x["title"].lower() for x in cc}
    m = max(int(x["id"][3:]) for x in cc)
    for topic, title, bullets, closing, part3 in CC:
        if title.lower() in have: continue
        m += 1; cc.append({"id": f"CC-{m:02d}", "topic": topic, "title": title, "bullets": bullets, "closing": closing, "part3": part3})
    p1p.write_text(json.dumps(p1, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
    ccp.write_text(json.dumps(cc, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
    print("part1", len(p1), "cue cards", len(cc))

main()
