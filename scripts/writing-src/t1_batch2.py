# Task 1 batch 2 (T1-36…T1-43): chart topics reported by test takers in Sep–Nov 2026.
# The real exam figures are not published, so the numbers here are illustrative; the chart type and topic follow the reports.
S = "Summarise the information by selecting and reporting the main features, and make comparisons where relevant."
ITEMS = [
dict(id="T1-36", type="bar", title="Percentage of the population living in urban areas, by world region, 2000, 2020 and 2040 (projected)",
prompt="The chart below shows the percentage of the population living in urban areas in five regions of the world in 2000 and 2020, with projections for 2040. " + S,
data=dict(kind="bar", unit="%", categories=["Africa", "Asia", "Europe", "Latin America", "North America"], series=[
 dict(name="2000", values=[35, 37, 71, 76, 79]),
 dict(name="2020", values=[43, 51, 75, 81, 83]),
 dict(name="2040 (projected)", values=[52, 60, 79, 85, 86])]),
overview="Overall, the proportion of people living in cities rises in every region and is expected to continue rising to 2040. The Americas and Europe are by far the most urbanised regions, but Africa and Asia show, and are expected to show, the fastest growth.",
keyFeatures=["North America and Latin America highest throughout: 79% and 76% in 2000, projected 86% and 85% in 2040.",
 "Europe: steady rise from 71% to a projected 79%.",
 "Asia: biggest increase, from 37% to 51% in 2020 and a projected 60% in 2040.",
 "Africa: lowest in every year but rising from 35% to a projected 52%, i.e. more than half urban by 2040."]),

dict(id="T1-37", type="mixed", title="Rail passengers and punctuality in a country, 2000-2009",
prompt="The first graph shows the number of passengers travelling by train in a country between 2000 and 2009. The second graph shows the percentage of trains that arrived on time over the same period. " + S,
data=dict(kind="mixed", parts=[
 dict(kind="line", unit="million passengers", xLabels=["2000","2001","2002","2003","2004","2005","2006","2007","2008","2009"], series=[
  dict(name="Passengers", values=[960, 955, 975, 1010, 1045, 1080, 1150, 1230, 1270, 1260])]),
 dict(kind="line", unit="% of trains on time", xLabels=["2000","2001","2002","2003","2004","2005","2006","2007","2008","2009"], series=[
  dict(name="Trains on time", values=[85, 79, 78, 80, 81, 84, 86, 88, 90, 91])])]),
overview="Overall, rail travel grew substantially over the decade, and after a fall in the early years, punctuality also improved steadily, so that by the end of the period more people were travelling on trains that were more reliable than before.",
keyFeatures=["Passengers: around 960 million in 2000-2001, then rising every year to a peak of 1,270 million in 2008, with a slight dip to 1,260 million in 2009.",
 "Fastest growth 2005-2007 (1,080 to 1,230 million).",
 "Punctuality fell from 85% (2000) to a low of 78% (2002).",
 "Then improved steadily to 91% by 2009, the highest figure in the period."]),

dict(id="T1-38", type="mixed", title="The silk industry in a country: employees and factories, 1851-1901",
prompt="The graphs below show the number of people employed in the silk industry and the number of silk factories in a country between 1851 and 1901. " + S,
data=dict(kind="mixed", parts=[
 dict(kind="line", unit="thousand employees", xLabels=["1851","1861","1871","1881","1891","1901"], series=[
  dict(name="Employees", values=[130, 115, 82, 64, 52, 38])]),
 dict(kind="bar", unit="factories", categories=["1851","1861","1871","1881","1891","1901"], series=[
  dict(name="Silk factories", values=[272, 254, 180, 150, 118, 90])])]),
overview="Overall, the silk industry declined sharply over the fifty-year period: both the number of employees and the number of factories fell continuously, with the steepest falls in the 1860s.",
keyFeatures=["Employees: from 130,000 in 1851 to 38,000 in 1901, a fall of about 70%.",
 "Largest drop 1861-1871 (115,000 to 82,000).",
 "Factories: from 272 to 90, about a third of the original number.",
 "Factories also fell most sharply in the 1860s (254 to 180); average workers per factory fell from about 480 to about 420."]),

dict(id="T1-39", type="map", title="A town centre today and planned future development",
prompt="The maps below show the centre of a town called Hartsfield as it is now and the plans for its future development. " + S,
data=dict(kind="map",
 before=dict(title="Hartsfield town centre, now", features=[
  dict(label="River", kind="water", x=0, y=85, w=100, h=15),
  dict(label="Main road", kind="road", x=0, y=45, w=100, h=6),
  dict(label="Shops", kind="building", x=5, y=55, w=30, h=20),
  dict(label="Bus station", kind="building", x=40, y=55, w=20, h=20),
  dict(label="Car park", kind="car_park", x=65, y=55, w=30, h=20),
  dict(label="Houses", kind="building", x=5, y=5, w=33, h=35),
  dict(label="Factory (closed)", kind="building", x=45, y=8, w=43, h=32)]),
 after=dict(title="Hartsfield town centre, planned", features=[
  dict(label="River", kind="water", x=0, y=85, w=100, h=15),
  dict(label="Riverside walk", kind="park", x=0, y=78, w=100, h=6),
  dict(label="Pedestrian street (no cars)", kind="road", x=0, y=45, w=100, h=6),
  dict(label="Shops and cafés", kind="building", x=5, y=55, w=30, h=20),
  dict(label="Library", kind="building", x=40, y=55, w=20, h=20),
  dict(label="Park", kind="park", x=65, y=55, w=30, h=20),
  dict(label="Houses", kind="building", x=5, y=5, w=33, h=35),
  dict(label="Apartments", kind="building", x=45, y=26, w=43, h=14),
  dict(label="New bus station", kind="building", x=45, y=8, w=20, h=15),
  dict(label="New car park", kind="car_park", x=67, y=8, w=21, h=15)])),
overview="Overall, the plans would make the town centre greener and more pedestrian-friendly: the main road would be closed to traffic, new leisure and public facilities would be added, and transport facilities would move to the north, onto the site of the old factory.",
keyFeatures=["Main road to become a pedestrian street; a riverside walk added along the river.",
 "Bus station replaced by a library; car park replaced by a park.",
 "Closed factory demolished: apartments, a new bus station and a new car park on its site.",
 "Shops extended to include cafés; the houses in the north-west unchanged."]),

dict(id="T1-40", type="line", title="Share of the workforce in five industries in a country, 1962-2012",
prompt="The graph below shows the percentage of the workforce employed in five industries in a country between 1962 and 2012. " + S,
data=dict(kind="line", unit="% of workforce", xLabels=["1962","1972","1982","1992","2002","2012"], series=[
 dict(name="Manufacturing", values=[26, 24, 19, 14, 11, 8]),
 dict(name="Agriculture", values=[11, 8, 6, 5, 4, 3]),
 dict(name="Retail", values=[13, 13, 14, 14, 12, 11]),
 dict(name="Health and social care", values=[5, 6, 8, 9, 11, 13]),
 dict(name="Finance and business services", values=[6, 7, 9, 11, 13, 15])]),
overview="Overall, employment shifted away from manufacturing and agriculture towards services. Manufacturing went from being by far the largest employer to one of the smallest, while finance and business services and health and social care grew steadily to become the two largest of the five.",
keyFeatures=["Manufacturing: from 26% to 8%, the largest fall.",
 "Agriculture: from 11% to just 3%.",
 "Retail: stable at 13-14% until 1992, then slightly down to 11%.",
 "Finance/business services: 6% to 15%, overtaking manufacturing by 2002; health/social care: 5% to 13%, level with manufacturing in 2002 and well ahead by 2012."]),

dict(id="T1-41", type="bar", title="Percentage of people visiting a museum at least once a year, by age group, 1980, 1995 and 2010",
prompt="The chart below shows the percentage of people in different age groups who visited a museum at least once a year in 1980, 1995 and 2010. " + S,
data=dict(kind="bar", unit="%", categories=["16-24", "25-44", "45-64", "65+"], series=[
 dict(name="1980", values=[38, 45, 41, 30]),
 dict(name="1995", values=[35, 48, 47, 34]),
 dict(name="2010", values=[41, 52, 55, 45])]),
overview="Overall, museum visiting became more popular in every age group by 2010, with the largest increases among older people. The 25-44 group was the most frequent visitors in 1980 and 1995, but by 2010 it had been overtaken by the 45-64 group.",
keyFeatures=["45-64: from 41% to 55%, the highest figure in 2010.",
 "65+: lowest in every year but up from 30% to 45%, the biggest increase.",
 "25-44: steady rise from 45% to 52%.",
 "16-24: the only group to fall in 1995 (38% to 35%), then up to 41% in 2010."]),

dict(id="T1-42", type="bar", title="Employment status of adults in a country, 2003 and 2013",
prompt="The chart below shows the employment status of adults in a country in 2003 and 2013. " + S,
data=dict(kind="bar", unit="% of adults", categories=["Full-time work", "Part-time work", "Unemployed", "Not in the labour force"], series=[
 dict(name="2003", values=[52, 11, 4, 33]),
 dict(name="2013", values=[47, 13, 5, 35])]),
overview="Overall, full-time employment remained the most common status in both years, but it became less common over the decade, while the proportions in part-time work, unemployment and outside the labour force all rose slightly.",
keyFeatures=["Full-time work: from 52% to 47%, the only category to fall.",
 "Not in the labour force: second largest, up from 33% to 35%.",
 "Part-time work: up from 11% to 13%.",
 "Unemployed: smallest group, 4% to 5%."]),

dict(id="T1-43", type="table", title="Daily oil production in four countries, 2000-2004 (million barrels per day)",
prompt="The table below shows daily oil production in four countries from 2000 to 2004. " + S,
data=dict(kind="table", columns=["Country", "2000", "2001", "2002", "2003", "2004"], rows=[
 ["Country A", "9.1", "8.8", "8.5", "9.8", "10.4"],
 ["Country B", "7.7", "7.7", "7.6", "7.4", "7.2"],
 ["Country C", "6.5", "7.0", "7.7", "8.5", "9.3"],
 ["Country D", "3.8", "3.8", "3.5", "3.9", "4.1"]]),
overview="Overall, Country A was the largest producer throughout, and production rose in three of the four countries. Country C showed by far the strongest growth, overtaking Country B, which was the only country whose output declined.",
keyFeatures=["Country A: dipped from 9.1 to 8.5 (2002) then rose to 10.4, the highest figure.",
 "Country C: steady growth from 6.5 to 9.3, overtaking Country B in 2002.",
 "Country B: gradual decline from 7.7 to 7.2.",
 "Country D: smallest producer, broadly stable at 3.5-4.1."]),
]
