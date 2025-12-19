
//  I have a list of purchases stored in the format of:


//    [
//      {
//        timestamp: '2020-03-14 12:35:00Z',
//       
//       user: {
//          first_name: 'john',
//          last_name: 'doe',
//          id: '12uwx',
//          last_login: '2020-03-14 12:34:00Z'
//        },

//        items: [
//          {
//           sku: 'iwuefsd124',
//           qty: 12,
//           unit_price: 32.24
//          },
//          ...
//        ]
//      },
//      ...
//    ]
 
 
//    write a function below that returns a list of the top 15 customers, rated by total amount spent,
//    for the last month in the format of:
 
//    [
//      'john doe',
//      ...
//    ]
 
 
 let purchaseType = {
     timestamp: String,
        user: {
            first_name: String, 
            last_name: String, 
            id: String,
            last_login: string
        },
        items: [
            {
            sku: string, 
            qty: Number,
            unit_price: number 
        }
    ]
 }

let user;
let total_spent;
let item_price;
let specificMonth = '2020-09'


function processPurchaseObject (purchasObject: purchaseType) => () => {
    //lastMonthsPurchases = purhaseObject.filter(purchasObject.timestamp === specficMonth);

    let top15CustomerIds;
    let customerSpent;

    //sum all purchases by user
    for(purchase in purchaseObject){
        if(purchase.timestamp === specificMonth){
            for(id in purchase.user.id){
                purchaseItems.map((item, idx) => {
                    userPurchaseSpent += item.unit_price;
                })
            customerSpent.push([id, userPurchaseSpent]);
            }
        }
    }

    //sort userPurchaseSpent array by descending
    sortedUserPurchases = customerSpent.sort((a, b) <= a-b);
    // [id, totalPurchasesAmount]

    top15Customers = sortedUserPurchases.slice(0,14);

    //return top 15 customer first and last names
    for(customer in purchaseOrder){
        for(topCustomers in top15Customers){
            if(topCustomers[0] === customer.user.id){
                console.log("First Name: ", customer.user.first_name, " Last Name: ", customer.user.last_name)
            }
        }
    }

    }

}
